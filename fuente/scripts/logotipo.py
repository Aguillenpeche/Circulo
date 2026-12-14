# Genera el logotipo (SVG con trazos, sin depender de fuentes), las pantallas de arranque
# blancas para cada iPhone/iPad y los iconos blancos. Se ejecuta una vez; el resultado se guarda.
import json, cairosvg
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
NAVY='#13243a'; GOLD='#9a6b12'
def texto(path, s, size, track=0.0):
    f=TTFont(path); gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm; k=size/upm
    x=0; partes=[]; xmin=ymin=1e9; xmax=ymax=-1e9
    for ch in s:
        g=cmap[ord(ch)]; pen=SVGPathPen(gs); gs[g].draw(pen); d=pen.getCommands()
        bp=BoundsPen(gs); gs[g].draw(bp)
        if bp.bounds:
            a,b,c,e=bp.bounds; xmin=min(xmin,x+a*k); xmax=max(xmax,x+c*k); ymin=min(ymin,b*k); ymax=max(ymax,e*k)
        if d: partes.append(f'<path transform="translate({x:.2f} 0) scale({k:.5f} {-k:.5f})" d="{d}"/>')
        x+=gs[g].width*k+track*size
    return partes,(xmin,xmax,ymin,ymax)
def cruz(cx,cy,r):
    # Círculo con una cruz latina dentro, de trazo redondeado (diseño propio).
    R=r*1.25; w=r*0.2
    return (f'<g fill="none" stroke="{GOLD}" stroke-width="{w:.2f}" stroke-linecap="round">'
            f'<circle cx="{cx:.2f}" cy="{cy+r*0.12:.2f}" r="{R:.2f}"/>'
            f'<path d="M{cx:.2f} {cy-R*0.5:.2f} V{cy+R*0.78:.2f} M{cx-R*0.42:.2f} {cy-R*0.08:.2f} H{cx+R*0.42:.2f}"/></g>')
def cruz_patada(cx,cy,r):
    w0=r*0.18; w1=r*0.5; pts=[]
    import math
    out=[]
    for ang in range(4):
        base=[(w0/2,0),(w1/2,r),(-w1/2,r),(-w0/2,0)]
        rot=[{0:(x,y),1:(-y,x),2:(-x,-y),3:(y,-x)}[ang] for x,y in base]
        out.append('M'+' L'.join(f'{cx+x:.2f} {cy+y:.2f}' for x,y in rot)+' Z')
    out.append(f'M{cx-w0:.2f} {cy-w0:.2f} h{2*w0:.2f} v{2*w0:.2f} h{-2*w0:.2f} Z')
    return f'<path fill="{GOLD}" d="{" ".join(out)}"/>'
# Logotipo: cruz, «Círculo de» y «estudios»
p1,b1=texto('/tmp/manrope500.ttf','Círculo de',56,-0.01)
p2,b2=texto('/tmp/manrope800.ttf','estudios',92,-0.035)
w1=b1[1]-b1[0]; w2=b2[1]-b2[0]; W=max(w1,w2)+8
r=26; y_cruz=r*1.25+3; y1=2*r*1.25+30+b1[3]; y2=y1+(-b1[2])+18+b2[3]; H=y2-b2[2]+4
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" aria-hidden="true">', cruz(W/2,y_cruz,r)]
svg.append(f'<g fill="{NAVY}" transform="translate({(W-w1)/2-b1[0]:.2f} {y1:.2f})" opacity=".82">'+''.join(p1)+'</g>')
svg.append(f'<g fill="{NAVY}" transform="translate({(W-w2)/2-b2[0]:.2f} {y2:.2f})">'+''.join(p2)+'</g>')
svg.append('</svg>')
logo='\n'.join(svg); open('scripts/logotipo.svg','w').write(logo)
VW,VH=W,H
def lienzo(w,h,frac):
    # logotipo centrado sobre blanco, ocupando 'frac' del lado menor
    lw=min(w,h)*frac; lh=lw*VH/VW
    inner=logo.split('>',1)[1].rsplit('</svg>',1)[0]
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}"><rect width="100%" height="100%" fill="#fff"/><svg x="{(w-lw)/2:.1f}" y="{(h-lh)/2:.1f}" width="{lw:.1f}" height="{lh:.1f}" viewBox="0 0 {VW:.0f} {VH:.0f}">{inner}</svg></svg>'
pantallas=json.load(open('scripts/pantallas.json'))
for a,b,e in pantallas:
    for w,h in ((a,b),(b,a)):
        W_,H_=w*e,h*e
        cairosvg.svg2png(bytestring=lienzo(W_,H_,0.5).encode(),write_to=f'public/arranque-blanco-{W_}x{H_}.png',output_width=W_,output_height=H_,background_color='white')
for n in (180,192,512):
    cairosvg.svg2png(bytestring=lienzo(n,n,0.74).encode(),write_to=f'public/icono-{n}.png',output_width=n,output_height=n,background_color='white')
cairosvg.svg2png(bytestring=lienzo(512,512,0.58).encode(),write_to='public/icono-maskable-512.png',output_width=512,output_height=512,background_color='white')
print('ok', len(pantallas)*2, 'pantallas')
