"""Score for 144 seconds at 24 frames per second."""
import numpy as np, subprocess,sys,wave
from pathlib import Path
sfx = Path(__file__).resolve().parents[1] / 'assets/audio/sfx'
R=32000
rng=np.random.default_rng(1944)
mix=np.zeros((R*144,2))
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
# The child's four notes return in the radio room and resolve on the title.
# Each entry is a cue time, bass note, upper voices and gain.
changes=[
 (0,38,[45,53,64],.062),(4,34,[41,50,57],.052),(9,31,[43,50,58],.055),
 (14,38,[45,52,53],.072),(20,33,[40,49,58],.09),(25,26,[38,45,52],.125),
 (29,27,[39,45,52],.114),(32,26,[38,45,53],.14),(35,27,[39,46,52],.123),
 (40,34,[41,50,57],.047),(44,31,[38,46,53],.085),(49,26,[38,45,52],.07),
 (56,33,[40,49,58],.082),(61,26,[38,45,53],.096),(65,34,[41,50,57],.089),
 (71,27,[39,46,52],.13),(75,33,[40,49,58],.107),(80,26,[38,45],.048),
 (84,31,[38,46,49],.116),(88,26,[38,45,51],.093),(91,34,[41,50,57],.048),
 (95,26,[38,45,52],.069),(101,34,[41,50,57],.084),(106,31,[38,46,53],.1),
 (110,33,[40,49,58],.093),(113,38,[45,53],.026),(116,26,[38,45],.04),
 (119,34,[41,50,57,62],.096),(124,31,[38,46,53,62],.108),
 (129,34,[41,50,57,65],.1),(132,33,[40,49,52,57],.12),(138,26,[38,45,53,64],.125)]
for (t,n,voices,v),end in zip(changes,[c[0] for c in changes[1:]]+[144]):
    for i,note in enumerate([n]+voices):
        strings(t+i*.05,note,end-t+(.2 if t==110 else .84),v*(1 if i<2 else .65),.12*(-1)**i)
for t in [1,9,40,91,119,138]:
    for k,n in enumerate([74,69,77,76] if t<138 else [74,69,77,74]):
        bell(t+k*1.18,n,.078 if t<119 else .108)
for t in [20,25,29,32,35,44,56,61,65,71,75,84,88,95,101,106,110,119,124,129,132,135,138]:
    hit(t,.39 if t in (32,71,88,110,138) else .225)
for t,d in [(0,6),(18,15),(32,11),(43,9),(68,12),(82,10),(118,23)]:air(t,d,.049)
for t in [20,25,32,44,61,71,84,88,101,110,119,124,132,138]:air(t-2,2,.092,True)
for start,end,n,beat in [(20,32,33,.6),(32,40,26,.5),(49,61,26,.75),(61,71,34,.5),
                         (71,80,33,.375),(95,101,26,.5),(101,110,31,.375),
                         (119,124,34,.5),(124,129,31,.5),(129,132,34,.375),(132,138,33,.375)]:
    for j,t in enumerate(np.arange(start,end,beat)):
        strings(t,n+12*(j%2),beat*.84,.078 if j%2==0 else .048)
        if j%4==0:hit(t,.11)
for t,n,d in [(95,53,3),(98,57,3),(101,62,3),(104,60,2),(106,58,3),
              (119,62,3),(121,65,3),(124,67,3),(126,69,3),(129,70,4),(132,69,3),
              (135,64,3),(138,62,5)]:
    strings(t,n,d,.068)
for cue in [
 (5,'foley-paper-a',.062,.2,1),(14,'foley-paper-b',.09,-.15,.86),
 (20,'stamp',.17,0,.72),(25,'foley-wind-a',.13,.12,.82),
 (29.3,'knock',.15,0,.8),(30,'knock',.17,0,.72),(32,'blast',.26,0,.68),
 (32.12,'glass-crack',.15,.18,.77),(32.3,'foley-wind-a',.2,.15,1),
 (36,'foley-metal-a',.135,.3,.81),(40,'foley-wind-b',.14,.2,.68),
 (44,'train-chuff',.13,-.36,.8),(45,'whistle',.074,-.28,.72),
 (56,'foley-paper-b',.09,.16,.85),(61,'foley-paper-a',.105,.08,.96),
 (65,'foley-metal-b',.12,.08,.84),(66,'rudolph-snort',.08,-.15,.94),
 (70.3,'plane',.21,-.28,.89),(75,'foley-wind-a',.12,.21,.86),
 (88,'depot-shutter',.235,0,.85),(88.4,'foley-metal-b',.18,0,.82),
 (95,'depot-radio',.15,-.22,1),(101,'depot-radio',.098,.22,.83),
 (106,'knock',.146,-.3,.92),(110,'foley-metal-a',.16,.16,.77),
 (113,'depot-radio',.091,-.14,.71),(116,'depot-radio',.15,.16,1),
 (119,'foley-paper-b',.092,0,1),(124,'foley-wind-a',.13,.12,.72),
 (130,'bark',.084,.17,.93),(132,'foley-wind-b',.14,-.22,.7)]:
    fx(*cue)
for j in range(8):fx(35+j*.57,'snow-step-'+('a' if j%2 else 'b'),.16-.012*j,.15*(-1)**j,.92)
for j in range(5):fx(80+j*.77,'wood-step',.1,-.4+j*.2,.8)
for j in range(3):fx(124+j*.88,'snow-step-a',.11,.1,.75+j*.07)
for t in (95.2,98.2):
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
