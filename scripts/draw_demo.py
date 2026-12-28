"""Draws the two sample photos for the demo home (original artwork, no real home)."""
import random, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
R = random.Random(4); W, H = 900, 1125
def box(x,y,w,h,c,extra=''): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="{c}" {extra}/>'
def t(x,y,s,size=20,c='#fff',a='middle'): return f'<text x="{x}" y="{y}" font-family="Arial" font-weight="700" font-size="{size}" fill="{c}" text-anchor="{a}">{s}</text>'
def folded(x,y,w,n,cs): return ''.join(f'<rect x="{x+R.randint(-4,4)}" y="{y-(i+1)*24}" width="{w}" height="23" rx="10" fill="{cs[i%len(cs)]}"/><rect x="{x+8}" y="{y-(i+1)*24+16}" width="{w-20}" height="3" fill="#0002"/>' for i in range(n))
DEFS='<defs><linearGradient id="st" x1="0" x2="1"><stop offset="0" stop-color="#5d8073"/><stop offset=".5" stop-color="#7fa093"/><stop offset="1" stop-color="#587a6e"/></linearGradient><linearGradient id="in" y2="1" x2="0"><stop offset="0" stop-color="#33473f"/><stop offset="1" stop-color="#4c665c"/></linearGradient><linearGradient id="wall" x2="1" y2="1"><stop offset="0" stop-color="#dfe3d6"/><stop offset="1" stop-color="#bcc6b9"/></linearGradient><linearGradient id="wood" y2="1" x2="0"><stop offset="0" stop-color="#b98a5a"/><stop offset="1" stop-color="#8a6038"/></linearGradient><filter id="sh"><feDropShadow dx="5" dy="7" stdDeviation="5" flood-opacity=".4"/></filter></defs>'
shelf=lambda y: box(110,y,680,18,'#8fb0a3')+box(110,y+18,680,16,'#0004')
def files(x,y):
    s=''
    for i,(c,w,h) in enumerate([('#b23b34',34,150),('#1f5fae',46,170),('#d8b04a',30,145),('#4b7f52',36,158)]):
        s+=box(x,y-h,w,h,c)+box(x+w/2-7,y-h+26,14,48,'#fff9'); x+=w+4
    return s
almirah=f'''<rect width="{W}" height="{H}" fill="url(#wall)"/>{box(60,40,780,1060,'url(#st)','filter="url(#sh)"')}{box(110,80,680,970,'url(#in)')}
<g filter="url(#sh)">{files(240,360)}{folded(480,360,250,5,['#c96f55','#e6d3a5','#7b5a86','#4f86a0'])}</g>{shelf(360)}
<g filter="url(#sh)">{folded(140,590,280,6,['#e8e2d2','#8e2f49','#d99a3a','#3c6d74'])}{folded(470,590,270,4,['#557a45','#d8c6c0','#33507a'])}</g>{shelf(590)}
{''.join(box(120,y,660,104,'url(#st)')+box(120,y,660,3,'#fff5')+box(410,y+46,80,14,'#d2d8d3','filter="url(#sh)"')+f'<circle cx="690" cy="{y+52}" r="11" fill="#caa24a"/><rect x="688" y="{y+48}" width="4" height="10" fill="#333"/>' for y in (640,752,864))}
<g filter="url(#sh)">{box(140,985,210,55,'#6b4a34')}{box(380,1000,170,40,'#23303c')}</g>'''
wood=lambda y: box(40,y,820,26,'url(#wood)')+box(40,y+26,820,14,'#0003')
def jar(x,y,w,h,c,lid): return box(x,y-h,w,h,'#eef4f0cc')+box(x+4,y-h*.72,w-8,h*.72-4,c)+box(x-3,y-h-20,w+6,24,lid)
kitchen=f'''<rect width="{W}" height="{H}" fill="#d5dfe0"/>{''.join(f'<path d="M0 {y}H900" stroke="#fff9" stroke-width="4"/>' for y in range(0,H,150))}{''.join(f'<path d="M{x} 0V{H}" stroke="#fff9" stroke-width="4"/>' for x in range(0,W,150))}
<g filter="url(#sh)"><rect x="110" y="285" width="130" height="50" rx="8" fill="#2f3438"/><path d="M240 278l46-14v92l-46-14z" fill="#e0a31c"/><ellipse cx="286" cy="310" rx="9" ry="46" fill="#fff3c4"/><rect x="160" y="279" width="30" height="9" rx="4" fill="#c43"/>
{jar(400,356,92,120,'#c9502c','#a33')}{jar(515,356,92,120,'#d9a92b','#a33')}{jar(630,356,92,120,'#7c8a3b','#a33')}</g>{wood(356)}
<g filter="url(#sh)">{box(110,540,150,130,'#3d7a8c')}{t(185,612,'TEA',30)}{jar(300,670,110,150,'#efe7d3','#365')}
{box(540,545,210,125,'#fbfbf8')}<path d="M632 570h26v28h28v26h-28v28h-26v-28h-28v-26h28z" fill="#2e8b57"/></g>{wood(670)}
<g filter="url(#sh)">{box(100,860,290,126,'#c23b2b')}{box(100,900,290,10,'#8e281c')}<path d="M185 860v-26h120v26" fill="none" stroke="#333" stroke-width="13"/>{box(225,892,40,26,'#ddd')}
<ellipse cx="600" cy="960" rx="125" ry="28" fill="#aab4b8"/><path d="M475 860h250v98a125 28 0 0 1-250 0z" fill="#c8d1d4"/><ellipse cx="600" cy="860" rx="125" ry="28" fill="#e4eaec"/><circle cx="600" cy="838" r="13" fill="#333"/></g>{wood(986)}'''
out=Path(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); pg=b.new_page(viewport={'width':W,'height':H})
    for n,s in (('demo-almirah',almirah),('demo-shelf',kitchen)):
        pg.set_content(f'<body style="margin:0"><svg width="{W}" height="{H}">{DEFS}{s}<rect width="{W}" height="{H}" fill="#120" opacity=".06"/></svg>'); pg.screenshot(path=str(out/f'{n}.jpg'),type='jpeg',quality=84)
    pg.set_viewport_size({'width':W*2,'height':H}); pg.set_content('<body style="margin:0;display:flex">'+''.join(f'<img src="data:image/jpeg;base64,{__import__("base64").b64encode((out/f"{n}.jpg").read_bytes()).decode()}">' for n in('demo-almirah','demo-shelf'))); pg.screenshot(path='/tmp/demo.png')
    b.close()
