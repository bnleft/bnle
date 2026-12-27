"""Split a stitched scene into ground, objects, sky and clouds, using the painted colour maps.

usage: layers.py wide|tall   (after scenes.py; writes src/assets/world/)
"""
import json,os,sys,numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
WHICH=sys.argv[1];k={'wide':'d','tall':'p'}[WHICH];BLD='.build';DST=f'../src/assets/world/{WHICH}';os.makedirs(DST,exist_ok=True)
LIGHT={'s':'sunset','d':'day','n':'night'}
# F: picture pixels for each painted pixel, as in scenes.py. Every place below is in painted pixels.
F={'d':1.5,'p':1.0}[k];z=lambda v:int(round(v*F));world=lambda y:round(y*F*2)
QUALITY={'d':78,'p':82}[k]
def resample(im,w,h,sharp=135):
    if im.size==(w,h):return im
    if w>im.size[0] or h>im.size[1]:
        return im.resize((w,h),Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2,percent=sharp,threshold=3))
    return im.resize((w,h),Image.BOX)
ld=lambda p:np.asarray(Image.open(p).convert('RGB')).astype(int)
C=dict(red=(255,0,0),green=(0,255,0),blue=(0,0,255),yellow=(255,255,0),magenta=(255,0,255),cyan=(0,255,255),white=(255,255,255),orange=(255,128,0),purple=(128,0,255),pink=(255,128,192),tree=(0,128,0),gray=(128,128,128),brown=(128,64,0),black=(0,0,0))
N=list(C);P=np.array([C[n] for n in N])
def cls(f):   # which colour each picture pixel is mostly painted in
    a=ld(f'source/{f}.jpg');h,w=z(a.shape[0]),z(a.shape[1]);q=np.argmin(((a[:,:,None]-P[None,None])**2).sum(-1),-1)
    if (h,w)==a.shape[:2]:return q
    filt=Image.BILINEAR if F>=1 else Image.BOX
    share=np.stack([np.asarray(Image.fromarray(((q==i)*255.).astype('float32')).resize((w,h),filt)) for i in range(len(N))],-1)
    share[...,-1]*=.9;return share.argmax(-1)
def pick(m,names):   # colour index map -> dict name -> mask
    return {v:m==N.index(c) for c,v in names.items()}
base={}
if k=='d':
    W,H,HZ=z(1984),z(756),int(np.ceil(378*F));A=cls('sg-d1');B=cls('sg-d2');M={};mid,east=z(1050),z(640)
    def put(n,m,x0):
        q=M.setdefault(n,np.zeros((H,W),bool));q[:,x0:x0+m.shape[1]]|=m
    a=pick(A,dict(red='arcade',green='caps',blue='pad',yellow='shop',magenta='cubes',cyan='arch',white='letters',orange='mill',purple='post',pink='house',tree='tree',brown='fence'))
    for n,m in a.items():m=m.copy();m[:,mid:]=False;put(n,m,0)
    b=pick(B,dict(white='letters',purple='post',pink='house',tree='tree',gray='dome',blue='book',green='palm',yellow='hut',red='beach',brown='fence'))
    for n,m in b.items():m=m.copy();m[:,:mid-east]=False;put(n,m,east)
    M['fence'][z(670):,z(680):z(840)]=False    # the bridge stays on the ground, people walk on it
    # Cut out only the front wooden railing & posts of the bridge so walkers pass behind it
    rail=Image.new('L',(1984,756),0);rd=ImageDraw.Draw(rail)
    for box in [(721,720,730,744),(746,719,754,738),(771,713,778,730),(794,705,801,722),(817,694,825,714)]:
        rd.rectangle(box,fill=255)
    rd.line([(725,726),(750,724),(775,717),(798,709),(821,699)],fill=255,width=4)
    rd.line([(725,740),(750,735),(775,728),(798,720),(821,711)],fill=255,width=4)
    M['bridgeRail']=np.asarray(rail.resize((W,H),Image.BILINEAR))>127
    base={'beach':world(554),'pad':world(513),'dome':world(550),'bridgeRail':world(744)}
else:
    W,H,HZ=z(756),z(2388),int(np.ceil(514*F));A=cls('sg-p1');B=cls('sg-p2');M={}
    def put(n,m,y0):
        q=M.setdefault(n,np.zeros((H,W),bool));q[y0:y0+m.shape[0]]|=m
    a=pick(A,dict(white='letters',blue='book',purple='post',brown='fence'))
    for n,m in a.items():m=m.copy();m[(z(1320) if n=='fence' else z(1244)):]=False;put(n,m,0)
    b=pick(B,dict(magenta='arch',yellow='shop',red='cubes',orange='mill',gray='dome',blue='flag'))
    for n,m in b.items():m=m.copy();m[:z(200)]=False;put(n,m,z(1044))
    # Cut out only the front rope railing & front posts of the rope bridge so couriers pass behind it
    rail=Image.new('L',(756,2388),0);rd=ImageDraw.Draw(rail)
    rd.rectangle((362,1599,372,1635),fill=255)
    rd.rectangle((545,1591,556,1624),fill=255)
    rd.line([(369,1606),(390,1615),(415,1621),(442,1625),(470,1626),(498,1622),(522,1612),(546,1598)],fill=255,width=4)
    M['bridgeRail']=np.asarray(rail.resize((W,H),Image.BILINEAR))>127 if (W,H)!=(756,2388) else np.asarray(rail)>127
    base={'bridgeRail':world(1646)}
SPLIT={'house','tree','fence','flag','letters'} if k=='p' else {'house','tree','fence'}
crumb=(F/.5)**2
objs=[];ids=np.zeros((H,W),np.uint8)
for n,m in M.items():
    if n not in('letters','arch','fence','flag','beach','palm','post','bridgeRail'):m=nd.binary_fill_holes(m)
    lab,c=nd.label(m,np.ones((3,3)));sz=nd.sum(m,lab,range(c+1))/crumb
    parts=[]
    if n=='letters' and k=='p':
        cy=nd.center_of_mass(m,lab,range(1,c+1));lo=np.isin(lab,[i+1 for i in range(c) if cy[i][0]>z(740) and sz[i+1]>12]);hi=m&~lo
        parts=[('letters',hi),('letters2',lo)]
    elif n in SPLIT:parts=[(n,lab==i) for i in range(1,c+1) if sz[i]>40]
    else:least=max(12,sz[1:].max()*{'post':.05,'letters':.1,'mill':.5,'dome':.1,'book':.1,'shop':.1,'hut':.1}.get(n,0));parts=[(n,np.isin(lab,[i for i in range(1,c+1) if sz[i]>least]))]
    for nm,q in parts:
        if not q.any():continue
        ys,xs=np.where(q);objs.append([nm,q,int(base.get(nm,ys.max()*2+2)),[int(xs.min()),int(ys.min()),int(xs.max()-xs.min()+1),int(ys.max()-ys.min()+1)]])
if k=='p':
    for o in objs:
        if o[0]=='letters':o[2]=world(748)
objs.sort(key=lambda o:o[2])
for i,o in enumerate(objs):ids[o[1]]=i+1
mat=np.round(np.asarray(Image.open(f'{BLD}/{k}-mat.png')).astype(float)/30).astype(int)
on=ids>0;grow=nd.binary_dilation(on,iterations=1)
idx=nd.distance_transform_edt(grow,return_distances=False,return_indices=True)
gm=np.where(grow,mat[idx[0],idx[1]],mat);Y,X=np.mgrid[0:H,0:W];gm[grow&(Y>=HZ)&(gm==0)]=2;gm[(gm==6)]=4
gm[grow&(Y<HZ)&(mat[idx[0],idx[1]]!=0)&(Y<HZ-2)&(np.abs(idx[0]-Y)>1)]=0

# ---- things that stand somewhere else, or bigger, than they were painted

names=[o[0] for o in objs]
MOVE={'mill':(-12,34),'book':(-24,0)} if k=='d' else {}
for n,(dx,dy) in MOVE.items():
    o=objs[names.index(n)];o[2]+=world(dy);o[3][0]+=z(dx);o[3][1]+=z(dy)
# Enlarged things are cut out of the full painting again, so they stay sharp. They overlap their
# neighbours, so they get their own strip under the object sheet; everything else keeps its place there.
# name: how much bigger, middle, bottom, rows to leave out
BIGGER={'post':dict(d=(1.45,None,746,(700,718)),p=(1.55,None,1290,(0,0)))[k]}
if k=='d':BIGGER['letters']=(1.16,981,482,(0,0))
def mend(a):
    """The windmill's roof was painted over the foot of the R. Build it again from the stone above."""
    if k=='d':a=a.copy();a[467:481,853:867]=a[452:466,853:867];a[467:481,867:871]=a[465,867:871]
    return a
big={};strip=0
for n,(by,middle,bottom,cut) in BIGGER.items():
    i=names.index(n);o=objs[i];x,y,w,h=o[3]
    x0,x1,y0,y1=[round(v/F) for v in(x,x+w,y,y+h)]
    rows=np.array([r for r in range(y0,y1) if not cut[0]<=r<cut[1]])
    m=np.array(Image.fromarray((o[1]*255).astype('uint8')).resize((round(W/F),round(H/F)),Image.BILINEAR if F!=.5 else Image.NEAREST))>127
    if n=='letters':m[467:481,853:871]=True;m[:,1077:1088]=False   # a seam in the colour maps
    m=m[rows][:,x0:x1]
    pw,ph=round((x1-x0)*by*F),round(len(rows)*by*F)
    near=nd.distance_transform_edt(~m,return_distances=False,return_indices=True)
    mask=np.asarray(Image.fromarray((m*255).astype('uint8')).resize((pw,ph),Image.BILINEAR))>127
    if middle is None:middle=(x+w/2)/F
    o[2]=world(bottom);o[3]=[round(middle*F-pw/2),z(bottom)-ph,pw,ph]
    big[i]=dict(rows=rows,x0=x0,x1=x1,near=near,mask=mask,at=strip,w=pw,h=ph);strip+=pw+4
    print(n,'enlarged to',o[3],'foot',o[2])
PH=max(b['h'] for b in big.values())
order=sorted(range(len(objs)),key=lambda i:objs[i][2]);ids=np.zeros((H+PH,W),np.uint8)
for n,i in enumerate(order):
    if i in big:b=big[i];ids[H:H+b['h'],b['at']:b['at']+b['w']][b['mask']]=n+1
    else:ids[:H][objs[i][1]]=n+1
Image.fromarray((ids*5).astype('uint8')).save(f'{DST}/objects.png',optimize=True)
json.dump([[objs[i][0],objs[i][2],*objs[i][3],*((big[i]['at'],H) if i in big else np.argwhere(objs[i][1]).min(0)[::-1].tolist())] for i in order],open(f'{DST}/objects.json','w'))

# ---- light: the paintings change the sky far more than the land, so the land gets its own

def ramp(v,a,b):v=np.clip((v-a)/(b-a),0,1);return v*v*(3-2*v)
def relight(im,t,y,lamps=1.):
    """`y` is how far down the picture each row stands, from 0 at the horizon to 1."""
    im=im.astype(float);lum=(im@[.3,.59,.11])[...,None]
    if t=='d':
        shade,light,near=np.array([.90,.93,1.03]),np.array([1.06,1.03,.96]),.95
    elif t=='s':
        shade,light,near=np.array([.74,.60,.86]),np.array([1.16,.94,.76]),.86
    else:
        shade,light,near=np.array([.52,.60,.88]),np.array([.70,.82,1.06]),.80
    out=im*(shade+(light-shade)*ramp(lum,40,190))*(1+(near-1)*y)
    if t=='n':   # lamps and lit windows keep burning
        lit=ramp(im[...,0]-im[...,2],70,130)*ramp(im[...,0],150,215);lit=(nd.gaussian_filter(lit,(.6,.6))*lamps)[...,None];out=out*(1-lit)+im*lit
    return np.clip(out,0,255)
RIM={'s':((255,196,120),.62),'n':((176,204,255),.42),'d':((255,250,220),.22)}
def rim(im,mask,middle,t):
    """A line of light along the edges that face the sun or moon, which stands behind the middle."""
    up=mask&~np.roll(mask,1,0);up[0]=mask[0];x=np.arange(mask.shape[1])[None]
    west=mask&~np.pad(mask,((0,0),(1,0)))[:,:-1]&(x>middle);east=mask&~np.pad(mask,((0,0),(0,1)))[:,1:]&(x<middle)
    color,strength=RIM[t];a=np.maximum(up*1.,np.maximum(west,east)*.8)*strength
    return im*(1-a[...,None])+np.array(color)*a[...,None]
def stone(im,mask,t):
    """The name has to stand out: brighter fronts, darker sides, and an ink line around every letter."""
    im=np.clip((im-150)*1.35+150+{'d':26,'s':18,'n':14}[t],0,255)*{'d':(1,1,.97),'s':(1,.93,.82),'n':(1.02,1.02,1.04)}[t]
    ink=mask&~nd.binary_erosion(mask,iterations=2 if F>1 else 1,border_value=0);im[ink]=im[ink]*.25+np.array((35,30,52))*.75;return np.clip(im,0,255)

def tidy(full):
    """Paint over what the windmill left behind on the hill, and let the shadows follow the bigger letters."""
    f=full.astype(float).copy();g=f.copy()
    def paste(piece,x,y,soft):
        h,w=piece.shape[:2];yy,xx=np.mgrid[0:h,0:w];e=np.clip(np.minimum(np.minimum(yy,h-1-yy)+1,np.minimum(xx,w-1-xx)+1)/soft,0,1)[...,None];g[y:y+h,x:x+w]=g[y:y+h,x:x+w]*(1-e)+piece*e
    paste(f[z(476):z(544),z(892):z(970)],z(828),z(476),z(12))
    f=g.copy();part=f[z(480):z(530),z(800):z(1180)];wide=np.asarray(Image.fromarray(part.astype('uint8')).resize((round(part.shape[1]*1.16),part.shape[0]),Image.LANCZOS)).astype(float)
    paste(wide,z(981)-round((z(990)-z(800))*1.16),z(480),z(10));return g
oi=nd.distance_transform_edt(~on,return_distances=False,return_indices=True)
down=lambda a:np.clip((a-HZ)/(H-HZ),0,1)
foot=np.zeros((H,W))
for i,o in enumerate(objs):foot[o[1]]=o[2]/2
foot=foot[oi[0],oi[1]]
lamps=np.ones((H,W))   # yellow things that are not lamps
for o in objs:
    if o[0] in('arch','beach','palm','hut','letters','letters2','bridgeRail'):lamps[o[1]]=0
xs=np.arange(W);sea=nd.binary_dilation(M['letters'],iterations=5) if k=='d' else None
if k=='d':gm[(Y>=HZ)&(Y<z(462))&sea]=2
cut=lambda full,b:np.asarray(resample(Image.fromarray(full[b['rows']][:,b['x0']:b['x1']][b['near'][0],b['near'][1]]),b['w'],b['h'],sharp=125)).astype(float)
for t in 'sdn':
    src=Image.open(f'{BLD}/full-{k}-{t}.png');lo=np.asarray(resample(src,W,H)).astype(float)
    g=lo[idx[0],idx[1]];soft=nd.gaussian_filter(g,(2.4*F,5*F,0));g=np.where(on[...,None],g*.45+soft*.55,g);g=np.where(grow[...,None],g,lo)
    if k=='d':
        for y in range(HZ,z(462)):   # calm sea behind the name
            row=sea[y];ok=(mat[y]==2)&~on[y]&~row
            for c in range(3):g[y,row,c]=np.interp(xs[row],xs[ok],soft[y][ok][:,c])*.6+np.interp(xs[row],xs[ok],lo[y][ok][:,c])*.4
        g=tidy(g)
    g=relight(g,t,down(Y)[...,None])
    Image.fromarray(g.astype('uint8')).save(f'{DST}/ground-{LIGHT[t]}.webp',quality=QUALITY,method=6)
    o=relight(lo,t,down(foot)[...,None],lamps)
    for q in objs:
        if q[0] in('letters','letters2','post','bridgeRail'):continue
        yy,xx=np.where(q[1]);box=(slice(yy.min(),yy.max()+1),slice(xx.min(),xx.max()+1));m=q[1][box]
        o[box]=np.where(m[...,None],rim(o[box],m,W/2-xx.min()-MOVE.get(q[0],(0,0))[0]*F,t),o[box])
    for q in objs:
        if q[0] in('letters','letters2') and k=='p':o[q[1]]=stone(o,q[1],t)[q[1]]
    o=o[oi[0],oi[1]];under=np.zeros((PH,W,3))
    for i,b in big.items():
        c=relight(cut(mend(np.asarray(src)) if objs[i][0]=='letters' else np.asarray(src),b),t,down(objs[i][2]/2))
        c=stone(c,b['mask'],t) if objs[i][0]=='letters' else rim(c,b['mask'],b['w']/2,t)
        # colours run on past the edge, so squeezing the picture leaves no dark fringe
        e=nd.distance_transform_edt(~b['mask'],return_distances=False,return_indices=True);c=c[e[0],e[1]]
        under[:b['h'],b['at']:b['at']+b['w']]=c;under[:b['h'],b['at']+b['w']:]=c[:,-1:]
    Image.fromarray(np.vstack([o,under]).astype('uint8')).save(f'{DST}/objects-{LIGHT[t]}.webp',quality=QUALITY,method=6)
if k=='d':   # grass, where the windmill and the first letters stood
    hill=(slice(z(484),z(548)),slice(z(812),z(900)));gm[hill][gm[hill]==4]=3
    gm[z(276):HZ-1,z(1472):z(1615)]=0;gm[z(276):z(352),z(1600):z(1632)]=0   # open sky, where the book stood
Image.fromarray((gm*30).astype('uint8')).save(f'{DST}/materials.png',optimize=True)

# ---- sky: nothing painted on the ground may leave a ghost in the sky or the clouds behind it

bad=nd.binary_dilation(on,iterations=z(10))[:HZ]|((mat!=0)[:HZ]&(gm==0)[:HZ])
obad=bad.copy()
if k=='d':bad[z(232):z(300),z(524):z(604)]=True   # painted chimney smoke; the engine makes its own
far=np.clip(1-nd.distance_transform_edt(~bad)/(18*F),0,1)[...,None]
low=(np.arange(HZ)/HZ)[:,None,None]
def sunny(q):
    """Warm the daytime sky: cream clouds, and a pale gold haze that deepens toward the sea."""
    q=q.astype(float);top,bottom=q.max(-1,keepdims=True),q.min(-1,keepdims=True);white=ramp(1-(top-bottom)/np.maximum(top,1),.70,.92)
    q=q*(1-white)+q*np.array((1.02,.965,.875))*white
    haze=.42*ramp(low,.45,1.);return np.clip(q*(1-haze)+np.array((255,232,190))*haze,0,255)
for t in 'sdn':
    q=np.asarray(Image.open(f'{BLD}/{k}-sky-{t}.webp').convert('RGB')).astype(float);f=q.copy();xs=np.arange(W)
    for y in range(HZ):
        ok=~bad[y]
        for c in range(3):f[y,:,c]=np.interp(xs,xs[ok],q[y][ok][:,c])
    soft=nd.gaussian_filter(f,(6*F,16*F,0),mode='nearest');q=q*(1-far)+soft*far
    if t=='d':q=sunny(q)
    Image.fromarray(q.astype('uint8')).save(f'{DST}/sky-{LIGHT[t]}.webp',quality=92,method=6)
    c=np.asarray(Image.open(f'{BLD}/{k}-cloud-{t}.webp').convert('RGBA'));ix=nd.distance_transform_edt(obad,sampling=(1.6,1),return_distances=False,return_indices=True);c=np.where(obad[...,None],c[ix[0],ix[1]],c)
    if t=='d':c=np.dstack([np.where(c[...,3:]>0,sunny(c[...,:3]),0),c[...,3]])
    Image.fromarray(c.astype('uint8'),'RGBA').save(f'{DST}/cloud-{LIGHT[t]}.webp',quality=86,method=6)

# ---- close-up plants, keyed off magenta

a=ld('source/fg.jpg');key=(a[...,0]>150)&(a[...,2]>150)&(a[...,1]<110);al=nd.binary_opening(~key,iterations=1);x=0
cuts=[(0,300,.60),(300,530,.54),(535,850,.54),(850,1035,.54),(1035,1344,.60)];ims=[]
for x0,x1,f in cuts:
    f*=F;q=a[380:750,x0:x1].astype(float);m=al[380:750,x0:x1].astype(float);m[q[...,0]-q[...,1]>90]*=(q[...,2][q[...,0]-q[...,1]>90]<90)
    w,h=round((x1-x0)*f),round(370*f);pm=np.dstack([Image.fromarray(np.float32(q[...,c]*m)).resize((w,h),Image.LANCZOS) for c in range(3)]);ma=np.asarray(Image.fromarray(np.float32(m)).resize((w,h),Image.LANCZOS))
    rgb=pm/np.maximum(ma,.01)[...,None];ims.append(np.dstack([np.clip(rgb,0,255),(ma>.5)*255]).astype('uint8'))
HH=max(i.shape[0] for i in ims);sheet=np.zeros((HH,sum(i.shape[1] for i in ims),4),'uint8');meta=[]
for i in ims:sheet[HH-i.shape[0]:,x:x+i.shape[1]]=i;meta.append([x,i.shape[1]]);x+=i.shape[1]
Image.fromarray(sheet).save(f'{DST}/plants.webp',quality=88,method=6);json.dump({'height':HH,'plants':meta},open(f'{DST}/plants.json','w'))
