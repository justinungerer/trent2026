"""Score for 72 seconds at 24 frames per second."""
import numpy as np, subprocess,sys,wave
from pathlib import Path
sfx = Path(__file__).resolve().parents[1] / 'assets/audio/sfx'
R=32000
rng=np.random.default_rng(1944)
mix=np.zeros((R*72,2))
def add(t,s,amp,pan=0):
    i=round(t*R)
    a=s[:len(mix)-i]*amp
    mix[i:i+len(a),0]+=a*(1-pan)
    mix[i:i+len(a),1]+=a*(1+pan)
def clock(d):return np.arange(round(R*d))/R
def freq(note):return 440*2**((note-69)/12)
def bell(t,n,v=.11):
    a=clock(5)
    b=sum(weight*np.cos(6.2831853*freq(n)*m*a)*np.exp(-a*dec) for m,weight,dec in [(1,1,.96),(2.003,.5,1.3),(3.01,.19,2.7),(5.12,.14,5.2)])
    add(t,b*np.minimum(a*125,1),v,.18*np.sin(n))
def strings(t,n,d,v,pan=0):
    a=clock(d)
    env=np.minimum(1,a/min(.85,d*.33))*np.minimum(1,(d-a)/min(1.25,d*.45))
    for k in [-1,1]:
        phase=2*np.pi*freq(n)*(a*(1+.0024*k)+.00012*np.sin(a*29+k)+.00042*np.sin(a*4+k))
        s=sum(np.sin(phase*m+k*.21*m)*m**-1.55 for m in range(1,9))
        add(t,s*env*(.84+.16*np.sin(a*3+k)),v*.55,pan+k*.24)
def hit(t,v):
    a=clock(2.6)
    drum=np.sin(2*np.pi*(43*a+7*(1-np.exp(-16*a))))*np.exp(-a*2.5)
    add(t,drum*v*np.minimum(1,160*a),1)
    add(t,np.interp(a,np.arange(0,2.7,.002),rng.normal(size=1350))*np.exp(-a*5),v*.27)
def air(t,d,v,rise=False):
    a=clock(d)
    b=np.interp(a,np.arange(0,d+.01,.003),rng.normal(size=len(np.arange(0,d+.01,.003))))
    env=np.sin(np.pi*a/d)**1.3 if not rise else (a/d)**3*np.minimum(1,(d-a)*18)
    add(t,b*env,v)
def fx(t,name,v,p=0,speed=1):
    data=subprocess.check_output(['ffmpeg','-v','error','-i',str(sfx / (name + '.wav')),'-ac','1','-ar',str(round(R/speed)),'-f','f32le','-'])
    a=np.frombuffer(data,dtype='<f4')
    add(t,a/max(.01,np.abs(a).max()),v,p)
for t,d,chord,v in [(0,6,[38,45,52,53],.067),(5,6,[34,41,50,57],.06),(10,4,[33,40,49,58],.095),(14,4,[26,38,45,53],.14),(17,5,[27,39,46,52],.12),(22,5,[34,41,50,57],.054),(26.6,5,[31,38,46,49],.115),(33.8,5,[38,45,53],.044),(38,5,[34,41,50],.048),(42,7,[26,38,45,52],.068),(48,6,[34,41,50,57],.09),(53,6,[31,38,46,53],.10),(58,5,[34,41,50,57,62],.11),(62,5,[33,40,49,52,57],.115),(66,6,[26,38,45,53,64],.115)]:
    for i,n in enumerate(chord):strings(t+i*.055,n,d,v*(1 if i<2 else .67),.12*(-1)**i)
for t,n in [(1,74),(2.5,69),(5,77),(6.5,76),(8,74),(10,69),(22,77),(23.5,76),(25,74),(34.5,69),(36,74),(38,77),(40,76),(48,62),(51,69),(58,74),(59.5,77),(61,81),(63,76),(66,74),(69,69)]:bell(t,n)
for t in [10,14,17,20,27,31,48,53,58,62,66]:hit(t,.38 if t in (14,31,66) else .21)
for t,d in [(0,6),(13,10),(21,9),(27,6),(56,13)]:air(t,d,.048)
for t in [14,17,27,31,48,58,66]:air(t-2,2,.095,True)
for t,n in [(14,38),(17,39),(48,34),(53,31),(58,34),(62,33)]:
    for j in range(6 if t<20 else 8):
        strings(t+j*.5,n+12*(j%2),.39,.097 if j%2==0 else .061)
for t,n,d in [(48,53,2),(49.6,57,2),(51,62,3),(53.5,60,2),(55,58,3),(58,62,3),(60,65,3),(62,64,4),(66,62,5)]:strings(t,n,d,.065)
for t,n,v,p,s in [(8,'foley-paper-a',.08,.2,1),(10,'stamp',.12,0,.72),(13,'knock',.15,0,.8),(13.45,'knock',.18,0,.83),(14,'blast',.24,0,.67),(14,'foley-wind-a',.2,.15,1),(14.4,'foley-paper-b',.14,-.2,1),(20,'foley-metal-a',.12,.3,.8),(22,'foley-wind-b',.115,.2,.68),(31,'depot-shutter',.23,0,1),(31.4,'foley-metal-b',.22,0,.85),(36,'foley-paper-a',.084,.2,.7),(42,'depot-radio',.13,-.22,1),(47,'depot-radio',.105,.22,.8),(53,'foley-paper-b',.095,0,1),(58,'foley-wind-a',.13,.12,.72),(62,'foley-wind-b',.16,-.2,.68)]:fx(t,n,v,p,s)
for j in range(8):fx(17+j*.57,'snow-step-'+('a' if j%2 else 'b'),.16-.012*j,.15*(-1)**j,.92)
for j in range(3):fx(58+j*.88,'snow-step-a',.11,.1,.75+j*.07)
for t in (42.8,45.8):
    for j in [0,.2,.4,.8,1.27,1.74,2.21,2.41,2.61]:
        a=clock(.3 if .7<j<2 else .1)
        add(t+j,np.sin(2*np.pi*730*a)*np.minimum(1,a*200)*np.minimum(1,(len(a)/R-a)*200),.035,-.1)
for delay,amt in [(.09,.16),(.163,.13),(.245,.11),(.377,.085),(.533,.058),(.709,.05)]:
    k=int(R*delay)
    mix[k:]+=mix[:-k,::-1]*amt
mix[-R*2:]*=np.linspace(1,0,R*2)[:,None]
mix=np.tanh(1.48*mix)*.91
print('rms',np.sqrt(np.mean(mix**2)))
with wave.open(sys.argv[1],'wb') as f:
    f.setparams((2,2,R,0,'NONE','none'))
    f.writeframes((mix*32767).astype('<i2').tobytes())
