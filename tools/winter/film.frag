#version 330
uniform sampler2D plate, words, haze;
uniform vec4 clockData; // elapsed, shot age, remaining, normalized position
uniform bool widescreen;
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
    vec3 rgb=texture(plate,loc).rgb;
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
