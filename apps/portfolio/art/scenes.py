"""Stitch the painted scenes together and cut out sky, clouds and materials.

usage: scenes.py wide|tall   (run from art/, writes to art/.build/)
"""
import sys,numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
SRC='source';OUT='.build';WHICH=sys.argv[1]
# picture pixels for each painted pixel: full native on phone, 1.5x HD on wide (2x linear over previous)
SCALE={'d':1.5,'p':1.0}
def resample(arr,W,H):
    im=Image.fromarray(arr.astype('uint8'))
    if im.size==(W,H):return im
    if W>im.size[0]:
        return im.resize((W,H),Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2,percent=135,threshold=3))
    return im.resize((W,H),Image.BOX)
load=lambda p:np.asarray(Image.open(p).convert('RGB')).astype(float)
def phone(A='plate-p',B='v3-p'):
    a=load(f'{SRC}/{A}.jpg');b=load(f'{SRC}/{B}.jpg');o=np.zeros((2388,756,3));o[:1344]=a
    t=np.clip((np.arange(300)-20)/180,0,1)[:,None,None];o[1044:1344]=a[1044:]*(1-t)+b[:300]*t;o[1344:]=b[300:];return o
def desk(c,l,rr):
    c,l,rr=[load(f'{SRC}/{n}.jpg') for n in(c,l,rr)]
    def fit(p,q,src):   # match a side panel's colour to the centre on the part they share
        o=src.copy()
        for k in range(3):
            a,b=np.polyfit(p[...,k].ravel()[::9],q[...,k].ravel()[::9],1);o[...,k]=src[...,k]*a+b
        return np.clip(o,0,255)
    l=fit(l[:,340:1300],c[:,20:980],l);rr=fit(rr[:,40:1010],c[:,360:1330],rr)
    o=np.zeros((756,1984,3));o[:,:1344]=l;o[:,1344:]=rr[:,704:]
    x=np.arange(1984);w=np.clip((x-335)/130,0,1)*np.clip((1650-x)/130,0,1)
    C=np.zeros_like(o);C[:,320:1664]=c;R=np.zeros_like(o);R[:,640:]=rr
    side=np.where((x<992)[None,:,None],o,R);return side*(1-w[None,:,None])+C*w[None,:,None]
def proc(k,ims,hor,glow,refl,letters,nowater,sandr,solid_sky,kill=[]):
    im=ims['s']
    F=SCALE[k];big=(F/.5)**2;z=lambda v:int(round(v*F));H,W=z(im.shape[0]),z(im.shape[1])
    lo=resample(im,W,H)
    c=np.asarray(lo).astype(float)
    hsv=np.asarray(lo.convert('HSV')).astype(float);h=hsv[...,0]*360/255;s=hsv[...,1]/255;v=hsv[...,2]/255
    Y,X=np.mgrid[0:H,0:W];hz=int(np.ceil(hor*F));R=lambda r:(X>=r[0]*F)&(X<r[2]*F)&(Y>=r[1]*F)&(Y<r[3]*F)
    m=np.full((H,W),4)
    below=Y>=hz
    w=below&(h>172)&(h<246)&(s>.27)
    for r in nowater:w&=~R(r)
    lab,n=nd.label(w);sz=nd.sum(w,lab,range(n+1));w=sz[lab]>140*big
    w=nd.binary_closing(w,iterations=3)&below&~((h>62)&(h<160)&(s>.25))
    for r in nowater:w&=~R(r)
    L=np.zeros_like(w)
    for r in letters:L|=R(r)&(v>.45)&(s<.42)&(h<70)
    L=nd.binary_closing(L,iterations=2)
    for r in refl:w|=R(r)&~nd.binary_dilation(L,iterations=1)
    g=below&(h>58)&(h<168)&(s>.18)&~w
    for r in nowater:g&=~R(r)
    sa=np.zeros_like(w)
    for r in sandr:sa|=R(r)&(h>18)&(h<56)&(v>.55)&(s>.2)
    m[g]=3;m[w]=2;m[sa&~w]=5;m[L]=6
    # sky: everything above the horizon that a flood from the top can reach across soft edges
    lum=c@[.3,.59,.11];
    sky=~below
    for r in solid_sky:
        sub=R(r)&~below
        dark=(lum<78)|((s<.32)&(v>.5))|((h>20)&(h<200)&(s>.2)&(v<.93)&~((h<36)&(v>.75)))
        blob=nd.binary_closing(sub&dark,iterations=2);blob=nd.binary_fill_holes(blob)
        lab,n=nd.label(blob);sz=nd.sum(blob,lab,range(n+1));blob=sz[lab]>25*big;sky&=~blob
    cloud=np.zeros((H,W),bool)
    for y in range(hz):
        row=lum[y];ok=sky[y];ref=np.percentile(row[ok],22) if ok.any() else 0
        cloud[y]=ok&(row>ref+7)&((X[y]<glow[0]*F)|(X[y]>glow[1]*F)|(y<hz*.72))
    K=np.zeros((H,W),bool)
    for q in kill:K|=nd.binary_dilation(R(q)&(s<.33),iterations=2)&sky
    cloud=nd.binary_opening(cloud,iterations=1);cloud=nd.binary_closing(cloud,iterations=3)&~below&~K
    cloud=nd.binary_fill_holes(cloud);lab,n=nd.label(cloud);sz=nd.sum(cloud,lab,range(n+1));cloud=sz[lab]>60*big
    lab,n=nd.label(cloud);bank=np.zeros_like(cloud)
    for i in range(1,n+1):
        q=lab==i;bot=np.where(q)[0].max()
        if bot>=hz-52*F or q[:,:z(32)].any() or q[:,-z(32):].any() or (bot>hz*.7 and any(q[:,z(e)-3:z(e)+3].any() for e in glow)):bank|=q
    cloud&=~bank
    hole=~sky&~below;idx=nd.distance_transform_edt(hole,return_distances=False,return_indices=True)
    fill=cloud[idx[0],idx[1]]&hole;m[sky]=0
    m[:,-1]=m[:,-2]=m[:,-3];m[:,0]=m[:,1]=m[:,2]
    Image.fromarray((m*30).astype('uint8')).save(f'{OUT}/{k}-mat.png',optimize=True)
    near=nd.binary_dilation(cloud,iterations=3)[:hz]
    for t,imv in ims.items():
        lov=resample(imv,W,H);cv=np.asarray(lov).astype(float);lv=cv@[.3,.59,.11];base=cv.copy()
        for y in range(hz):
            good=~(cloud[y]|~sky[y]);good=nd.binary_erosion(good,iterations=2,border_value=1)
            if good.sum()<4:good=~cloud[y]
            xs=np.where(good)[0]
            for q in range(3):base[y,:,q]=np.interp(np.arange(W),xs,cv[y][xs][:,q])
        base[:hz]=nd.gaussian_filter(base[:hz],sigma=(10*F,20*F,0),mode='nearest')
        star=(lv-nd.median_filter(lv,size=7)>9)[:hz];star=nd.binary_dilation(star)&(Y[:hz]<hz*.75)
        keep=sky[:hz]&~near&~star;base[:hz][keep]=cv[:hz][keep]
        for q in kill:
            x1=z(q[2])
            for y in range(z(q[1])-2,z(q[3])+2):base[y][K[y]]=np.median(cv[y][x1+3:x1+14],axis=0)
        cc=np.where((sky&cloud)[...,None],cv,0);cc[fill]=cv[idx[0],idx[1]][fill];ca=(sky&cloud)|fill
        Image.fromarray(np.dstack([cc,ca*255]).astype('uint8')[:hz],'RGBA').save(f'{OUT}/{k}-cloud-{t}.webp',lossless=True)
        Image.fromarray(base[:hz].astype('uint8')).save(f'{OUT}/{k}-sky-{t}.webp',quality=94)
        lov.save(f'{OUT}/{k}-land-{t}.webp',quality=93,method=6)
    pal=np.array([[40,40,90],[0]*3,[40,150,255],[60,220,80],[150,120,110],[255,220,60],[255,60,200]])
    dbg=pal[m].astype(float);dbg[(m==0)&cloud]=[255,170,170];Image.fromarray((dbg*.75+c*.25).astype('uint8')).save(f'{OUT}/{k}-dbg.png')
    return dbg
dd={'s':desk('v3-d','ext-L','ext-R'),'d':desk('d-day','ext-L-day','ext-R-day'),'n':desk('d-night','ext-L-night','ext-R-night')}
pp={'s':phone(),'d':phone('p1-day','p2-day'),'n':phone('p1-night','p2-night')}
# the cleared billboard: patched in, left blank for the engine to draw on
def patch(o,src,oy,boxes):
    for x0,y0,x1,y1 in boxes:
        h,w=y1-y0,x1-x0;yy,xx=np.mgrid[0:h,0:w];e=np.clip(np.minimum(np.minimum(yy,h-1-yy),np.minimum(xx,w-1-xx))/6,0,1)[...,None]
        o[oy+y0:oy+y1,x0:x1]=o[oy+y0:oy+y1,x0:x1]*(1-e)+src[y0:y1,x0:x1]*e
raw={k:pp[k][1044:].copy() for k in 'sdn'};P={k:load(f'{SRC}/lg-p-{k}.jpg') for k in 'sdn'}
rawd={k:dd[k].copy() for k in 'sdn'};DD={k:load(f'{SRC}/lg-d-{k}.jpg') for k in 'sdn'};cb=(585,338,716,482)
for k in 'sdn':
    patch(dd[k],DD[k],0,[(384,244,526,354),(146,312,246,354),cb])
    # same dark tiles in every light: day cube, tinted; only the cube's own green and black pixels
    q=DD['d'][338:482,585:716].copy();t=DD[k][338:482,585:716];w={'s':(.92,.86,.86),'d':(1,1,1),'n':(.66,.74,.86)}[k]
    yy,xx=np.mgrid[338:482,585:716];inn=nd.gaussian_filter(((np.abs(xx-638)<43)&(yy>384+np.abs(xx-638)*.5)&(yy<472-np.abs(xx-638)*.5)).astype(float),.8)[...,None]
    dd[k][338:482,585:716]=dd[k][338:482,585:716]*(1-inn)+q*w*inn
    o=dd[k];o[250:344,422:512]=(35,38,61);o[252:342,424:510]={'s':(122,120,140),'d':(140,146,160),'n':(104,112,142)}[k];o[256:338,428:506]=(10,10,10)
    # one roof board shape for every light: relight the sunset patch with the roof's own colour shift
    b=(152,372,266,512);R=(slice(380,560),slice(60,290));q=P['s'].copy()
    for c in range(3):
        u,v=np.polyfit(raw['s'][R][...,c].ravel(),raw[k][R][...,c].ravel(),1);q[...,c]=np.clip(P['s'][...,c]*u+v,0,255)
    patch(pp[k],q,1044,[b]);patch(pp[k],P[k],1044,[(540,436,704,604)])
    bw,bh=35,39;fc={'s':(122,120,140),'d':(140,146,160),'n':(104,112,142)}[k];
    for i in range(-3,bw+2):
        for j in range(-2,bh+2):
            u,v=i,j;ed=i<0 or i>=bw or j<0 or j>=bh;out=i==-3 or i==bw+1 or j==-2 or j==bh+1
            c=(35,38,61) if out else fc if ed else (10,10,10)
            X=174+i*2;Y=1454+j*2-2*round((i+3)*.36);pp[k][Y:Y+2,X:X+2]=c
def sh(a):return[(q[0]+320,q[1],q[2]+320,q[3]) for q in a]
K={'wide':'d','tall':'p'}[WHICH]
if 'd' in K:proc('d',dd,378,(800,1182),sh([(520,380,820,414)]),sh([(484,410,856,484)]),sh([(505,465,575,570),(870,410,1035,550),(60,380,275,470),(1155,380,1300,430),(740,540,870,710),(45,595,150,700)])+[(145,318,250,475),(255,385,352,446),(1815,450,1984,565)],sh([(870,660,1000,756)])+[(1640,515,1984,690)],sh([(60,290,262,378),(262,340,382,378),(1150,280,1300,378)])+[(418,246,516,378),(140,316,250,378),(1600,305,1984,378)],sh([(208,240,276,292)]))
if 'p' in K:proc('p',pp,514,(300,520),[(170,516,480,584)],[(104,600,655,768),(505,580,655,768),(294,732,460,872)],[(30,1430,350,1660),(85,1775,220,2040),(455,1840,720,2040),(40,890,225,1075),(0,1000,60,1090),(600,1240,756,1410),(0,1290,70,1400),(640,2010,756,2090),(0,1880,110,2200)],[(550,860,700,990),(215,1755,390,1890),(0,2100,640,2388)],[(480,495,560,514),(0,500,110,514)])

for k in 'sdn':
    if 'd' in K:Image.fromarray(dd[k].astype('uint8')).save(f'{OUT}/full-d-{k}.png')
    if 'p' in K:Image.fromarray(pp[k].astype('uint8')).save(f'{OUT}/full-p-{k}.png')
