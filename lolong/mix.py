"""Rebuild the 15-second score, foley, fitted narration and aligned captions."""
import json
import subprocess
from pathlib import Path
import numpy as np
from scipy import signal

here = Path(__file__).resolve().parent
engine = here.parent / ".claude/skills/claude-3d-animated-shorts/engine/lolong"
sr = 48000
tempo = 1.0
lead = .25
total = 15
rng = np.random.default_rng(2011)
t = np.arange(total*sr)/sr
bed = np.zeros((len(t), 2))

def add(at, sample, pan=0):
    start = int(at * sr)
    n = min(len(sample), len(t)-start)
    bed[start:start+n] += sample[:n, None] * np.sqrt([(1-pan)/2, (1+pan)/2])

def time(duration):
    return np.arange(int(duration*sr))/sr

def noise(x, low, high):
    sos = signal.butter(3, [low, high], fs=sr, btype='bandpass', output='sos')
    n = signal.sosfilt(sos, rng.normal(size=len(x)))
    return n / max(.001, n.std())

def env(x, rise, decay):
    return (1-np.exp(-x/rise))*np.exp(-x/decay)*np.minimum(1,(x[-1]-x)/.02)

def boom(at, freq, gain):
    x=time(1.3)
    wave=np.sin(2*np.pi*(freq*x+2.8*(1-np.exp(-13*x))))
    add(at, gain*wave*env(x,.007,.27))

def splash(at, gain):
    x=time(.85)
    add(at,gain*noise(x,180,3100)*env(x,.016,.12),-.26)
    for _ in range(24):
        y=time(.14)
        f=rng.uniform(400,1650)
        add(at+rng.uniform(.045,.65),gain*.32*np.sin(2*np.pi*(f*y+6*(1-np.exp(-45*y))))*env(y,.002,.023),rng.uniform(-.7,.7))

# Moving insect calls, soft water and a warm, unresolved D minor score.
for pan in [-.7,.75]:
    add(0,.006*noise(t,120,800)*(1+.19*np.sin(t*2+pan)),pan)
    carrier = np.sin(2*np.pi*(3640+pan*330)*t)
    add(0,.005*carrier*np.maximum(0,np.sin(t*5+pan))**8*(.5+.5*np.sin(t*264)),pan)
for at, notes in [(0,[73.42,110,146.83]),(6,[65.41,98,130.81]),(9,[58.27,87.31,116.54]),(12,[73.42,110,174.61])]:
    x=time((6 if at==0 else 3)+.13)
    for i,f in enumerate(notes):
        e=(1-np.exp(-x/.22))*np.clip((x[-1]-x)/.43,0,1)
        add(at,.019*e*(np.sin(2*np.pi*f*x)+.24*np.sin(2*np.pi*f*2.003*x)),(i-1)*.35)
for at, freq, gain in [(3.08, 63, .072), (4.65, 57, .06), (9.10, 78, .043), (12, 51, .12)]:
    boom(at, freq, gain)

# Short, panned swells begin before the visual handoff and decay into the next shot.
for index, cut in enumerate([3, 6, 9, 12]):
    x = time(.58)
    swell = np.sin(np.pi * x / .58)**2
    air = noise(x, 170 + index * 40, 1450 + index * 280)
    add(cut - .29, (.018 + .008 * (index == 3)) * air * swell, (-1)**index * .32)
splash(.44,.034)
splash(3.08,.065)
for at in [3.22,3.67,4.20]:
    x=time(.28)
    tone = np.sin(2*np.pi*(160*x+140*x*x)+1.8*np.sin(2*np.pi*35*x))
    add(at,.056*(tone+.53*noise(x,420,2100))*env(x,.018,.098),.32)
    add(at+.055,.025*noise(x,700,3100)*env(x,.006,.048),-.18)
splash(4.65,.11)
splash(5.17,.046)
for at in [9.22,10.05,10.21,10.36,10.50,10.63,10.76,10.88]:
    x=time(.085)
    add(at,.044*(noise(x,750,3400)+np.sin(2*np.pi*620*x))*env(x,.001,.011),.23)
for freq in [920, 1380]:
    x = time(.28)
    add(10.88, .016*np.sin(2*np.pi*freq*x)*env(x,.002,.056),.12)
for i,f in enumerate([293.66,349.23,440]):
    x=time(2)
    add(12.05+.13*i,.028*np.sin(2*np.pi*f*x)*env(x,.018,.67),.32*(i-1))

def ff(args, data=None):
    return subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*args],input=data,stdout=subprocess.PIPE,check=True).stdout

vo = np.frombuffer(ff(['-i',str(here/'voice_raw.mp3'),'-af',f'atempo={tempo},highpass=f=65','-ar',str(sr),'-ac','1','-f','f32le','pipe:1']),np.float32)
voice=np.zeros(len(t))
k=int(lead*sr)
n_vo=min(len(vo),len(t)-k)
voice[k:k+n_vo]=vo[:n_vo]
rms=np.sqrt(signal.sosfilt(signal.butter(1,8,fs=sr,output='sos'),voice**2).clip(0))
bed *= (1-.3*np.clip(rms/.10,0,1))[:,None]
bed *= (np.minimum(1,t/.03)*np.minimum(1,(total-t)/.38))[:,None]
mix=(bed+voice[:,None]).astype('<f4')
ff(['-f','f32le','-ar',str(sr),'-ac','2','-i','pipe:0','-af','loudnorm=I=-15:TP=-1.6:LRA=7','-ar',str(sr),'-c:a','pcm_s24le',str(here/'mix.wav')],mix.tobytes())
raw=json.loads((here/'timing_raw.json').read_text())
cues=[]
for line, groups in zip(raw['lines'], [[2,4,3,2,4,3],[4,2,3,2,3,2,2]],strict=True):
    off=0
    for n in groups:
        words=line['words'][off:off+n]
        off+=n
        stop=line['words'][off]['t'] if off<len(line['words']) else line['end']
        convert=lambda v:round((v-.3)/tempo+lead,3)
        cues.append(dict(start=convert(words[0]['t']),end=convert(stop),text=' '.join(w['w'] for w in words)))
    assert off==len(line['words'])
engine.mkdir(parents=True,exist_ok=True)
(engine/'cues.json').write_text(json.dumps(cues,indent=2)+'\n')
