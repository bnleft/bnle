# split a finished scene into ground + object layers using the painted colour maps
import sys,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
S,k=sys.argv[1],sys.argv[2]
ld=lambda p:np.asarray(Image.open(p).convert('RGB')).astype(int)
C=dict(red=(255,0,0),green=(0,255,0),blue=(0,0,255),yellow=(255,255,0),magenta=(255,0,255),cyan=(0,255,255),white=(255,255,255),orange=(255,128,0),purple=(128,0,255),pink=(255,128,192),tree=(0,128,0),gray=(128,128,128),brown=(128,64,0),black=(0,0,0))
N=list(C);P=np.array([C[n] for n in N])
def cls(f):
    a=ld(f'{S}/mock/{f}/mockup.jpg');h,w=a.shape[0]//2,a.shape[1]//2
    q=np.argmin(((a[:,:,None]-P[None,None])**2).sum(-1),-1);q=q[:h*2,:w*2].reshape(h,2,w,2).transpose(0,2,1,3).reshape(h,w,4)
    cnt=np.stack([(q==i).sum(-1) for i in range(len(N))],-1);cnt[...,-1]=cnt[...,-1]*.9;return cnt.argmax(-1)
def pick(m,names):   # colour index map -> dict name -> mask
    return {v:m==N.index(c) for c,v in names.items()}
base={}
if k=='d':
    W,H,HZ=992,378,189;A=cls('sg-d1');B=cls('sg-d2');M={}
    def put(n,m,x0):
        z=M.setdefault(n,np.zeros((H,W),bool));z[:,x0:x0+m.shape[1]]|=m
    a=pick(A,dict(red='arcade',green='caps',blue='pad',yellow='shop',magenta='cubes',cyan='arch',white='letters',orange='mill',purple='post',pink='house',tree='tree',brown='fence'))
    for n,m in a.items():m=m.copy();m[:,525:]=False;put(n,m,0)
    b=pick(B,dict(white='letters',purple='post',pink='house',tree='tree',gray='dome',blue='book',green='palm',yellow='hut',red='beach',brown='fence'))
    for n,m in b.items():m=m.copy();m[:,:525-320]=False;put(n,m,320)
    M['fence'][335:,340:420]=False    # the bridge stays on the ground, people walk on it
    base={'beach':554,'pad':513,'dome':550}
else:
    W,H,HZ=378,1194,257;A=cls('sg-p1');B=cls('sg-p2');M={}
    def put(n,m,y0):
        z=M.setdefault(n,np.zeros((H,W),bool));z[y0:y0+m.shape[0]]|=m
    a=pick(A,dict(white='letters',blue='book',purple='post',brown='fence'))
    for n,m in a.items():m=m.copy();m[(660 if n=='fence' else 622):]=False;put(n,m,0)
    b=pick(B,dict(magenta='arch',yellow='shop',red='cubes',orange='mill',gray='dome',blue='flag'))
    for n,m in b.items():m=m.copy();m[:100]=False;put(n,m,522)
SPLIT={'house','tree','fence','flag','letters'} if k=='p' else {'house','tree','fence'}
objs=[];ids=np.zeros((H,W),np.uint8)
for n,m in M.items():
    if n not in('letters','arch','fence','flag','beach','palm','post'):m=nd.binary_fill_holes(m)
    lab,c=nd.label(m,np.ones((3,3)));sz=nd.sum(m,lab,range(c+1))
    parts=[]
    if n=='letters' and k=='p':
        cy=nd.center_of_mass(m,lab,range(1,c+1));lo=np.isin(lab,[i+1 for i in range(c) if cy[i][0]>370 and sz[i+1]>12]);hi=m&~lo
        parts=[('letters',hi),('letters2',lo)]
    elif n in SPLIT:parts=[(n,lab==i) for i in range(1,c+1) if sz[i]>40]
    else:parts=[(n,np.isin(lab,[i for i in range(1,c+1) if sz[i]>12]))]
    for nm,q in parts:
        if not q.any():continue
        ys,xs=np.where(q);objs.append([nm,q,int(base.get(nm,ys.max()*2+2)),[int(xs.min()),int(ys.min()),int(xs.max()-xs.min()+1),int(ys.max()-ys.min()+1)]])
if k=='p':
    for o in objs:
        if o[0]=='letters':o[2]=748
objs.sort(key=lambda o:o[2])
for i,o in enumerate(objs):ids[o[1]]=i+1
mat=np.round(np.asarray(Image.open(f'{k}-mat.png')).astype(float)/30).astype(int)
on=ids>0;grow=nd.binary_dilation(on,iterations=1)
idx=nd.distance_transform_edt(grow,return_distances=False,return_indices=True)
gm=np.where(grow,mat[idx[0],idx[1]],mat);Y=np.mgrid[0:H,0:W][0];gm[grow&(Y>=HZ)&(gm==0)]=2;gm[(gm==6)]=4
gm[grow&(Y<HZ)&(mat[idx[0],idx[1]]!=0)&(Y<HZ-2)&(np.abs(idx[0]-Y)>1)]=0
Image.fromarray((gm*30).astype('uint8')).save(f'{k}-mat.png',optimize=True);Image.fromarray((ids*5).astype('uint8')).save(f'{k}-obj.png',optimize=True)
oi=nd.distance_transform_edt(~on,return_distances=False,return_indices=True)
for t in 'sdn':
    lo=np.asarray(Image.open(f'full-{k}-{t}.png').resize((W,H),Image.BOX)).astype(float)
    g=lo[idx[0],idx[1]];soft=nd.gaussian_filter(g,(1.2,2.5,0));g=np.where(on[...,None],g*.45+soft*.55,g);g=np.where(grow[...,None],g,lo)
    Image.fromarray(g.astype('uint8')).save(f'{k}-land-{t}.webp',quality=92,method=6)
    Image.fromarray(lo[oi[0],oi[1]].astype('uint8')).save(f'{k}-objs-{t}.webp',quality=92,method=6)
    if t=='d':
        dbg=g.copy();Image.fromarray(dbg.astype('uint8')).save(f'{k}-ground.png')
json.dump([[o[0],o[2],*o[3]] for o in objs],open(f'{k}-objs.json','w'))
print(k,[(o[0],o[2]) for o in objs])
# nothing painted on the ground may leave a ghost in the sky or the clouds behind it
bad=nd.binary_dilation(on,iterations=5)[:HZ]|((mat!=0)[:HZ]&(gm==0)[:HZ])
obad=bad.copy()
if k=='d':bad[116:150,262:302]=True   # painted chimney smoke; the engine makes its own
far=np.clip(1-nd.distance_transform_edt(~bad)/9,0,1)[...,None]
for t in 'sdn':
    q=np.asarray(Image.open(f'{k}-sky-{t}.webp').convert('RGB')).astype(float);f=q.copy();xs=np.arange(W)
    for y in range(HZ):
        ok=~bad[y]
        for c in range(3):f[y,:,c]=np.interp(xs,xs[ok],q[y][ok][:,c])
    soft=nd.gaussian_filter(f,(3,8,0),mode='nearest');q=q*(1-far)+soft*far;Image.fromarray(q.astype('uint8')).save(f'{k}-sky-{t}.webp',quality=94)
    c=np.asarray(Image.open(f'{k}-cloud-{t}.webp').convert('RGBA'));ix=nd.distance_transform_edt(obad,sampling=(1.6,1),return_distances=False,return_indices=True);c=np.where(obad[...,None],c[ix[0],ix[1]],c);Image.fromarray(c.astype('uint8'),'RGBA').save(f'{k}-cloud-{t}.webp',lossless=True)
if k=='d':   # close-up plants, keyed off magenta
    a=ld(f'{S}/mock/fg/mockup.jpg');key=(a[...,0]>150)&(a[...,2]>150)&(a[...,1]<110);al=nd.binary_opening(~key,iterations=1);out=[];X=0
    cuts=[(0,300,.30),(300,530,.27),(535,850,.27),(850,1035,.27),(1035,1344,.30)];ims=[]
    for x0,x1,f in cuts:
        q=a[380:750,x0:x1].astype(float);m=al[380:750,x0:x1].astype(float);m[q[...,0]-q[...,1]>90]*=(q[...,2][q[...,0]-q[...,1]>90]<90)
        w,h=round((x1-x0)*f),round(370*f);pm=np.dstack([Image.fromarray(np.float32(q[...,c]*m)).resize((w,h),Image.BOX) for c in range(3)]);ma=np.asarray(Image.fromarray(np.float32(m)).resize((w,h),Image.BOX))
        rgb=pm/np.maximum(ma,.01)[...,None];ims.append(np.dstack([np.clip(rgb,0,255),(ma>.5)*255]).astype('uint8'))
    HH=max(i.shape[0] for i in ims);sheet=np.zeros((HH,sum(i.shape[1] for i in ims),4),'uint8');meta=[]
    for i in ims:sheet[HH-i.shape[0]:,X:X+i.shape[1]]=i;meta.append([X,i.shape[1]]);X+=i.shape[1]
    Image.fromarray(sheet).save('fg.webp',lossless=True);Image.fromarray(sheet).save('fg.png');json.dump([HH,meta],open('fg.json','w'))
