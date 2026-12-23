"""Chamber score for chapter films and effects-only mixes for level scenes."""
import wave
from functools import lru_cache
import numpy as np
from pathlib import Path

R=24000
SFX=Path(__file__).resolve().parents[2]/'assets/audio/sfx'
@lru_cache(None)
def sound(name):
    with wave.open(str(SFX/(name+'.wav')),'rb') as f:
        assert f.getsampwidth()==2, name
        src=np.frombuffer(f.readframes(f.getnframes()),'<i2').reshape(-1,f.getnchannels()).mean(axis=1)
        return np.interp(np.arange(0,len(src),f.getframerate()/R),np.arange(len(src)),src)/max(1,abs(src).max())

@lru_cache(512)
def voice(kind,n):
    d={'bow':10,'bell':5,'drum':3,'pulse':1,'rise':2}[kind]
    t=np.arange(R*d)/R
    f=440*2**((n-69)/12)
    tau=np.pi*2
    if kind=='drum':
        return np.sin(tau*(42*t+6*(1-np.exp(-19*t))))*np.exp(-t*2.65)*np.minimum(1,t*120)
    if kind=='rise':
        return np.interp(t,np.arange(0,2,.002),np.random.default_rng(42).normal(size=1000))*(t/d)**3*np.minimum(1,(d-t)*17)
    if kind=='bell':
        return sum(w*np.cos(tau*f*m*t)*np.exp(-t*k) for w,m,k in [(1,1,1),(.46,2.003,1.45),(.21,3.01,2.2),(.09,5.1,3.7)])*np.minimum(t*110,1)
    phi=tau*f*(t+.00016*np.sin(t*28)+.00038*np.sin(t*4.2))
    tone=sum((np.sin(phi*m*.998)+np.sin(phi*m*1.002))*(.48/m**1.53) for m in range(1,8))
    return tone*(.83+.16*np.sin(t*3))*np.minimum(1,t*(28 if kind=='pulse' else 1.6))*np.minimum(1,(d-t)*2)

def score(path,shots,chapter,act):
    n=shots[-1][0]
    mix=np.zeros((n*1000,2))
    def put(t,src,vol,pan=0,length=None):
        at=max(0,round(t*R))
        if at>=len(mix):return
        src=src[:len(mix)-at]
        if length:
            src=src[:round(R*length)]
            src=src*np.minimum(1,np.arange(len(src),0,-1)/(R*min(length*.4,.92)))
        mix[at:at+len(src)]+=src[:,None]*np.array([1-pan,1+pan])*vol
    key=[-2,0,-2,0,2,-3,0,-5,0,2,0,0][chapter]
    changes=[[0,-4,-7,-5,-9,-4,-5,0],[0,-7,-5,-9,-7,-4,-5,0],[0,3,-4,-7,-5,3,-5,0],[0,-5,3,-4,-7,-4,-5,0]][act]
    for i,(frame,asset,kind,fx,line) in enumerate(shots[:-1]):
        t=frame/24
        length=(shots[i+1][0]-frame)/24
        last=i==len(shots)-2
        hard=kind in 'be' or (act==3 and i%3==1)
        # Level openings and closings share the live gameplay playlist.
        if act == 0:
            root=38+key+(0 if last else changes[i%8])
            light=chapter==9 or (last and chapter in [2,5,8])
            for j,interval in enumerate([0,7,12,16 if light else 15]):
                put(t+j*.047,voice('bow',root+interval),[.12,.079,.08,.058][j],.28*(-1)**j,length+.48)
            if hard or last or i%4==0:
                put(t,voice('drum',0),.45 if hard else .27)
                if t:put(t-2,voice('rise',0),.063 if hard else .032)
            if i==0 or last or i%4==2:
                motif=[74,69,77,76] if not last else [74,77,81,74]
                for j,pitch in enumerate(motif[:4 if last else 3]):
                    put(t+.2+j*length*.215,voice('bell',pitch+key),.072 if last else .048,.18*(-1)**j)
            if hard or (i%3==1 and chapter in [1,2,3,7,10]):
                interval=[.50,.44,.36,.4][act]
                for j in range(int(length/interval)):
                    put(t+j*interval,voice('pulse',root+12*(j%2)),.105 if j%3==0 else .062,.16*(-1)**j,.44)
        if kind in 'wsbr':
            put(t,sound('foley-wind-a' if i%2 else 'foley-wind-b'),.103,.14*(-1)**i,length)
        # Let the shock cross the stereo field before debris hits the ground.
        if fx=='blast':
            put(t+.30,sound('foley-impact-b'),.21,-.53,length)
            put(t+.72,sound('foley-metal-a'),.12,.58,length)
        elif fx=='gunfire':
            put(t+.64,sound('gunfire'),.09,-.6,length)
        elif fx=='mac-growl':
            put(t+.14,sound('snow-step-b'),.095,-.25,length)
        if fx=='arm':
            put(t+1.8,sound('lever'),.39,-.12)
            for lamp in range(3):
                put(t+1.93+.23*lamp,sound('foley-metal-a'),.17,.18*(lamp-1),.19)
        elif fx=='throttle':
            put(t+.32,sound('lever'),.36,.2)
            put(t+.64,voice('drum',0),.6)
            # Twin rising engine harmonics with staggered reflections from the cliffs.
            age=np.arange(5*R)/R
            phase=2*np.pi*np.cumsum(46+65*(1-np.exp(-age*1.55)))/R
            roar=sum(np.sin(m*phase)*w for m,w in [(1,.48),(1.025,.3),(2,.21),(3,.14),(6,.07)])
            roar*=np.minimum(1,age*9)*np.exp(-age*.59)
            put(t+.6,sound('plane'),.31,-.12,4.8)
            for lag,gain,side in [(0,.35,0),(.69,.16,-.78),(1.36,.115,.79),(2.24,.08,-.45)]:
                put(t+.61+lag,roar,gain,side,4.8)
                put(t+1.03+lag,voice('bell',79),gain*.23,side,3.4)
        elif fx=='punch':
            put(t+length-.22,sound(fx),.54)
            put(t+length-.21,voice('drum',0),.62)
        elif fx:
            put(t+.09 if hard else t+.45,sound(fx),.28 if hard else .18,.24*(-1)**i,length+.28)
    for s,v in [(.085,.17),(.17,.12),(.34,.08),(.49,.052)]:
        lag=int(s*R)
        mix[lag:]+=mix[:-lag,::-1]*v
    mix[-R:]*=np.linspace(1,0,R)[:,None]
    with wave.open(str(path),'wb') as f:
        f.setparams((2,2,R,0,'NONE','none'))
        f.writeframes((np.tanh(1.62*mix)*30800).astype('<i2').tobytes())
