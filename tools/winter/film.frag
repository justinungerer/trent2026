#version 330
uniform sampler2D plate, words, haze;
uniform vec4 clockData; // elapsed, shot age, remaining, normalized position
uniform bool widescreen, throughBars;
uniform sampler2D skyline, archive;
uniform int cutaway, cockpit;
uniform vec4 lens; // crop, focus
uniform vec4 cues; // zoom endpoints, atmosphere, direction
uniform vec4 mixData; // film fade, warmth, caption fade, shot seed
in vec2 uv;
out vec4 color;
vec2 hash(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.xx+q.yz)*q.zy);
}
float flakes(vec2 p,float t,float scale,float speed,float radius,float stretch){
    vec2 st=(p-vec2(speed*(t*.47+.038*sin(t*2.)),t))*scale;
    vec2 cell=floor(st);
    vec2 h=hash(cell);
    vec2 b=fract(st)-.13-.74*h;
    b.x-=.045*sin(t*7.+h.y*40.)+speed*.47*b.y;
    b.y/=stretch;
    return h.x*h.x*(1.-smoothstep(.0,radius*scale*(.4+h.y),length(b)));
}
void main(){
    float t=clockData.x, a=clockData.y, u=clockData.w;
    float k=mixData.w, dir=cues.w;
    int kind=int(cues.z);
    bool fire=kind==4, blast=kind==5, rain=kind==3, beam=kind==2||kind==6;
    bool outside=kind!=0&&kind!=6&&kind!=4;
    float jolt=blast?exp(-4.*a):0.;
    float p=mix(u,smoothstep(0.,1.,u),.72);
    vec2 extent=lens.xy/mix(cues.x,cues.y,p);
    vec2 focus=lens.zw+vec2(dir*.09*(p-.5),.025*sin(3.14*p));
    focus+=jolt*vec2(.026*sin(a*60.),.044*cos(a*44.));
    vec2 loc=uv*extent+(1.-extent)*clamp(focus,.01,.99);
    // Rack down to the arming panel, then pull back from the throttle to the pass.
    if(cockpit==1){
        float down=smoothstep(.66,2.02,a);
        extent=lens.xy/mix(1.04,2.08,down);
        loc=uv*extent+(1.-extent)*vec2(mix(.5,.88,down),mix(.31,.997,down));
    }else if(cockpit==2){
        float pull=smoothstep(.34,2.55,a);
        extent=lens.xy/mix(1.74,1.04,pull);
        loc=uv*extent+(1.-extent)*vec2(.46,mix(.96,.19,pull));
        loc+=vec2(sin(a*47.),cos(a*31.))*.006*exp(-2.*abs(a-.74));
    }
    vec3 rgb=texture(plate,loc).rgb;
    if(cockpit==1){
        for(int i=0;i<3;i++){
            vec2 lamp=vec2(.684,.847)+float(i)*vec2(.11,.008);
            float d=length((loc-lamp)*vec2(1.,2.016));
            float on=smoothstep(1.93,2.02,a-.23*float(i));
            rgb*=1.-.88*(1.-smoothstep(.032,.057,d))*(1.-on);
            rgb+=vec3(1.,.13,.02)*on*.72*exp(-18.*d);
        }
    }else if(cockpit==2){
        float power=smoothstep(.58,1.5,a);
        float trail=1.-smoothstep(.045,.14,abs(loc.y-.207+.21*loc.x));
        float spark=texture(haze,vec2(loc.x-a*.92,loc.y*6.)).r;
        rgb+=vec3(1.,.65,.2)*trail*power*(.14+spark*.72+.12*sin(24.*a));
        rgb+=vec3(.55,.36,.13)*exp(-3.*abs(a-1.35));
    }
    if(throughBars){
        vec2 city=vec2(.5,.27)+(uv-.5)*vec2(.81-.08*p,.256-.025*p);
        vec3 firelight=texture(skyline,city).rgb;
        float gap=smoothstep(.032,.19,dot(rgb,vec3(.25,.65,.1)));
        rgb=mix(rgb*.64,firelight,gap);
    }
    vec2 xy=uv*(widescreen?vec2(1.77778,1.):vec2(1.,1.77778));
    float value=dot(rgb,vec3(.25,.65,.1));
    float warm=mixData.y;
    // Preserve practical lights and keep detail in blue-black winter shadows.
    float amber=smoothstep(.025,.22,rgb.r-rgb.b);
    rgb=mix(vec3(value),rgb,.78+.25*amber);
    rgb=(rgb-.32)*1.105+.306;
    rgb+=vec3(-.027,.002,.043)*(1.-amber)*(1.-warm);
    rgb+=vec3(.055,.022,-.01)*warm;
    float flicker=.48+.13*sin(t*12.+k)+.12*sin(22.*t)+.20*cos(t*4.);
    rgb+=amber*flicker*vec3(.14,.073,.023);
    float cloud=texture(haze,xy*.49+vec2(t*.027,k)).r;
    float vapor=texture(haze,xy*.95+vec2(-t*.04,k+.011*t)).r;
    float fog=cloud*vapor;
    rgb=mix(rgb,vec3(.49,.6,.71),fog*(outside?.23:.063)*(1.-value));
    if(beam){
        float line=mix(-.4,1.4,dir>0.?p:1.-p)-.33*(uv.y-.5);
        float path=1.-smoothstep(.023,.053+.13*uv.y,abs(uv.x-line));
        rgb+=path*(.04+.19*fog)*vec3(.79,.88,1.);
    }
    float edge=dir>0.?uv.x:1.-uv.x;
    float flame=exp(-3.3*length(vec2(edge,xy.y-.78)));
    rgb+=(fire||blast?1.:.17)*vec3(1.,.42,.09)*flame*(.22+flicker*.35+fog);
    rgb+=vec3(1.,.68,.33)*jolt*(.16+.95*flame);
    if(cutaway==4){
        // A passing headlight catches the passenger's eyes through the glass.
        vec2 q=vec2(.50,.19)+(uv-vec2(.5,.37))*vec2(.48,.625)*(1.-.22*p);
        float face=texture(archive,clamp(q,0.,1.)).r;
        float sweep=uv.y+.16*(uv.x-.5)-mix(.04,.75,p);
        float slit=1.-smoothstep(.065,.25,abs(sweep));
        float glow=smoothstep(.03,.34,u)*(1.-smoothstep(.68,.96,u));
        float grain=hash(floor(gl_FragCoord.xy)+floor(t*24.)).x-.5;
        vec3 reflection=vec3(.74,.83,1.)*pow(face,1.38)*(.23+.85*slit);
        reflection+=vec3(.82,.34,.16)*slit*pow(face,2.)*uv.x*.36;
        rgb=rgb*(.43-.25*glow)+glow*(reflection+grain*.038);
    }else if(cutaway>0){
        // Frame the archival still independently of the painted background.
        bool first=cutaway==1, last=cutaway==3;
        vec2 jitter=hash(vec2(floor(t*24.),12.))-.5;
        float width=first?1.46-.21*p:last?.93-.20*p:1.20+.16*p;
        vec2 center=vec2(first?.68:last?.5:.32,last?.31:.355);
        vec2 q=vec2(.5,.19)+(uv-center)*vec2(width,width*.413)+jitter*.002;
        float luma=texture(archive,clamp(q,0.,1.)).r;
        float gate=smoothstep(0.,.12,min(q.x,1.-q.x))*smoothstep(0.,.055,q.y);
        gate*=1.-smoothstep(.39,.56,q.y);
        if(cutaway==2) gate*=1.-smoothstep(.59,.82,q.x);
        float grain=hash(floor(gl_FragCoord.xy)+floor(t*24.)).x-.5;
        float beam=.91+.048*jitter.x+.04*sin(t*31.);
        vec3 light=mix(vec3(.52,.65,.86),vec3(1.,.83,.65),smoothstep(.38,.65,q.x));
        vec3 printColor=light*pow(max(0.,luma-.045),1.32)*beam+vec3(.018,.022,.03)+grain*.036;
        float reveal=first?smoothstep(.05,.82,a):last?smoothstep(.79,1.17,a):smoothstep(.32,1.35,a);
        rgb=mix(rgb,printColor,gate*reveal*(last?1.:.95));
    }
    // A blast bleaches the exposure, then leaves the eye struggling to adjust.
    if(blast){
        float shock=exp(-a*8.);
        float afterimage=smoothstep(.05,.34,a)*exp(-a*1.45);
        rgb=mix(rgb,vec3(1.,.81,.59),.51*shock);
        rgb*=1.-afterimage*vec3(.42,.65,.81);
    }
    float dist=length((uv-.5)*vec2(1.23,1.));
    rgb*=1.-.47*smoothstep(.28,.84,dist);
    rgb=max(rgb,vec3(.012,.028,.052));
    float dust=0.;
    if(outside){
        float vel=rain?-.65:-.86;
        dust=.46*flakes(xy,t*(rain?1.4:.102),13.,vel,rain?.0014:.0026,rain?12.:1.6);
        dust+=.72*flakes(xy,t*(rain?2.:.215),7.,vel,rain?.0016:.0044,rain?15.:1.35);
        if(!rain) dust+=.44*flakes(xy,t*.34,3.4,-1.15,.012,1.32);
        rgb+=dust*vec3(.8,.89,1.);
    }else{
        dust=flakes(xy,-t*.058,8.,.57,.003,1.15);
        rgb+=dust*vec3(.58,.42,.22);
    }
    if(fire||blast)rgb+=vec3(1.,.49,.1)*flakes(xy,-t*.42,9.,-.7,.003,2.5)*(1.-edge);
    if(widescreen){
        rgb*=vec3(.88,.91,.97)*(1.-.5*smoothstep(.26,.66,dist));
        rgb*=smoothstep(.025,.09,uv.y);
        if(warm<0.) rgb*=.32;
    }
    rgb*=1.-.87*smoothstep(.54,.87,uv.y);
    vec4 caption=texture(words,uv);
    rgb=mix(rgb,caption.rgb,caption.a*mixData.z);
    color=vec4(mix(vec3(.009,.018,.035),rgb,mixData.x),1.);
}
