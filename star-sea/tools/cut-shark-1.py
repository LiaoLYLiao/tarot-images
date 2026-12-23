# 把 shark-1.webp 拆成可動的圖層（pets/shark-1-part-*.webp）。座標是把圖放大到高 1400 時量的
import cv2,numpy as np
from PIL import Image
P='/home/user/tarot-images/star-sea/pets/'; S=1400/690
def load(f): return np.array(Image.open(P+f).convert('RGBA')).astype(np.float32)
I=load('shark-1.webp'); HH,WW=I.shape[:2]
def curve(p):
    p=np.array(p,float)/S; n=len(p); o=[]
    for i in range(n):
        a,b,c,d=p[i-1],p[i],p[(i+1)%n],p[(i+2)%n]
        for t in np.linspace(0,1,8,endpoint=False): o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(o)
def poly(p,smooth=True):
    q=curve(p) if smooth else np.array(p,float)/S
    m=np.zeros((HH*4,WW*4),np.uint8); cv2.fillPoly(m,[np.round(q*4).astype(np.int32)],255)
    return cv2.resize(m,(WW,HH),interpolation=cv2.INTER_AREA).astype(np.float32)/255
rgb=np.clip(I[...,:3]*(I[...,3:]/255)+np.array([58,63,85])*(1-I[...,3:]/255),0,255).astype(np.uint8)
def refine(m,band=9):
    k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(band,band)); b=(m>.5).astype(np.uint8)
    e,d=cv2.erode(b,k),cv2.dilate(b,k); g=np.full(b.shape,cv2.GC_BGD,np.uint8); g[d>0]=cv2.GC_PR_BGD; g[b>0]=cv2.GC_PR_FGD; g[e>0]=cv2.GC_FGD
    ys,xs=np.where(d>0); y0,y1,x0,x1=max(ys.min()-25,0),ys.max()+25,max(xs.min()-25,0),xs.max()+25
    G=g[y0:y1,x0:x1].copy(); cv2.grabCut(rgb[y0:y1,x0:x1].copy(),G,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
    r=np.zeros(b.shape,np.float32); r[y0:y1,x0:x1]=((G==1)|(G==3)); r=cv2.morphologyEx(r,cv2.MORPH_OPEN,np.ones((3,3))); r=cv2.GaussianBlur(r,(7,7),0); r=(r>.5).astype(np.float32)
    return cv2.GaussianBlur(r,(3,3),0)
def diffuse(c,k):
    # 由粗到細把已知的顏色往外擴散，填出被遮住的地方
    if min(k.shape)<4: 
        w=k.sum(); return np.broadcast_to((c*k[...,None]).sum((0,1))/max(w,1e-6),c.shape).copy()
    h,w=k.shape; s=(max(w//2,1),max(h//2,1)); kk=cv2.resize(k,s,interpolation=cv2.INTER_AREA); cc=cv2.resize(c*k[...,None],s,interpolation=cv2.INTER_AREA)/np.maximum(kk,1e-6)[...,None]
    low=cv2.resize(diffuse(cc,np.minimum(kk*4,1)),(w,h),interpolation=cv2.INTER_LINEAR)
    return c*k[...,None]+low*(1-k[...,None])
LA=[(366,858),(400,828),(450,825),(500,840),(522,870),(518,910),(490,940),(460,960),(445,990),(420,1015),(385,1022),(345,1005),(322,975),(324,932),(338,890)]
RA=[(607,840),(612,800),(640,770),(680,752),(740,750),(790,775),(830,830),(850,880),(845,920),(820,950),(790,957),(755,945),(715,918),(680,900),(630,880),(610,862)]
ST=[(550,850),(565,820),(590,822),(607,850),(640,882),(700,915),(668,985),(682,1040),(670,1055),(600,1040),(525,1080),(508,1070),(498,985),(452,965),(470,945),(515,915),(525,880)]
LF=[(252,1095),(262,1070),(290,1055),(330,1052),(400,1060),(440,1085),(452,1140),(435,1190),(410,1230),(385,1250),(360,1266),(330,1258),(300,1230),(275,1180),(255,1130)]
RF=[(505,1340),(520,1300),(560,1260),(620,1225),(680,1215),(720,1235),(715,1285),(680,1340),(630,1382),(560,1398),(520,1388)]
HD=[(236,824),(150,800),(100,690),(90,560),(120,400),(250,280),(330,180),(440,80),(580,80),(660,150),(640,250),(700,322),(745,346),(800,392),(850,452),(888,540),(882,612),(862,650),(800,662),(740,685),(660,725),(615,755),(560,784),(510,788),(440,784),(380,795),(320,812),(270,826)]
CL=[(-20,880),(80,880),(180,905),(240,955),(300,962),(318,985),(300,1000),(290,1050),(258,1070),(250,1100),(258,1140),(292,1206),(200,1205),(150,1270),(110,1370),(-20,1370)]
CR=[(795,745),(850,712),(905,700),(950,740),(995,775),(985,812),(1045,900),(1110,1000),(1100,1070),(1060,1130),(960,1210),(910,1165),(830,1185),(820,1225),(750,1205),(780,1130),(850,1095),(850,1030),(860,960),(858,900),(840,830)]
TL=[(695,215),(690,150),(980,-30),(1160,-30),(1160,860),(1090,925),(1040,895),(985,812),(995,775),(950,735),(918,690),(925,665),(935,590),(940,500),(900,445),(850,410),(790,368),(730,316),(700,260)]
BS=[(300,985),(290,1060),(300,1160),(330,1205),(400,1240),(470,1272),(540,1282),(700,1306),(770,1290),(850,1240),(888,1195),(880,1130),(868,1040),(858,900),(845,800),(780,740),(620,750),(400,800),(330,880)]
A=I[...,3]/255
m={}
m['armR']=refine(poly(RA)); m['armL']=refine(poly(LA)); m['footL']=refine(poly(LF)); m['star']=refine(poly(ST))*(1-m['armR'])*(1-m['armL'])
front=np.maximum.reduce(list(m.values()))
m['footR']=cv2.GaussianBlur(poly(RF),(9,9),0)*(1-front)
m['capeR']=refine(poly(CR),7)*(1-front); m['capeL']=refine(poly(CL),7)*(1-front)
m['head']=refine(poly(HD),9)*(1-front)
m['tail']=poly(TL)*(1-m['head'])*(1-m['capeR'])
# 圍巾領圈＋繩子：顏色偏黃或在脖子一帶，蓋在頭前面
used=np.maximum.reduce(list(m.values())); rest=np.clip(1-used,0,1)
hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV); neck=poly([(200,800),(500,770),(620,740),(740,670),(860,600),(960,600),(1010,780),(860,800),(800,770),(690,752),(620,800),(600,850),(540,850),(520,840),(440,825),(350,850),(300,960),(200,960)],False)
y=((hsv[...,0]>10)&(hsv[...,0]<32)&(hsv[...,1]>95)).astype(np.uint8); cord=((hsv[...,0]>85)&(hsv[...,0]<112)&(hsv[...,2]<190)).astype(np.uint8)*(poly([(480,770),(640,740),(625,800),(600,850),(545,850),(530,815)],False)>.5)
c=cv2.morphologyEx(np.maximum(y,cord.astype(np.uint8)),cv2.MORPH_CLOSE,np.ones((7,7))); c=cv2.GaussianBlur((c*neck),(3,3),0)
m['collar']=np.clip(c,0,1)*rest
def solid(a):
    c,l,st,_=cv2.connectedComponentsWithStats((a>.15).astype(np.uint8),connectivity=8); big=[i for i in range(1,c) if st[i,4]>=60]
    return a*np.isin(l,big)
rope=((hsv[...,0]>8)&(hsv[...,0]<30)&(hsv[...,1]>125)&(cv2.erode((poly(HD)>.5).astype(np.uint8),np.ones((13,13)))==0)).astype(np.float32)*neck*m['head']; rope=cv2.GaussianBlur(cv2.morphologyEx((rope>.4).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5))).astype(np.float32),(3,3),0)*m['head']
m['collar']=np.clip(m['collar']+rope,0,1); m['head']=np.clip(m['head']-rope,0,1)
bs=poly(BS); left=np.clip(rest-m['collar'],0,1)
# 肚子以外剩下的細邊，歸給最近的那一層
names=['head','tail','capeR','capeL','collar']; dist=np.stack([cv2.distanceTransform((m[k]<.5).astype(np.uint8),cv2.DIST_L2,5) for k in names]); near_i=dist.argmin(0); body=cv2.morphologyEx(((left*bs*A)>.5).astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5))); body=cv2.GaussianBlur(body.astype(np.float32),(3,3),0)
m['body']=np.minimum(left,body); spare=(left-m['body'])*(np.arange(HH)[:,None]<470)
for i,k in enumerate(names): m[k]=np.clip(m[k]+spare*(near_i==i),0,1)
def ext(mask,shape,feather=1): # 只在 shape 內把這一層往被遮住的地方延伸
    core=cv2.erode((mask*A>.97).astype(np.uint8),np.ones((3,3))).astype(np.float32)
    return core,shape
out={}
wide=lambda ks,d: cv2.dilate((np.maximum.reduce([m[k] for k in ks])>.2).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(d,d)))
def layer(n,src=I,grow=None,er=3,avoid=None):
    M=m[n]; a=solid(M*A); core=cv2.erode((M*A>.97).astype(np.uint8),np.ones((er,er))).astype(np.float32)
    if avoid is not None: core=core*(1-avoid)
    col=diffuse(src[...,:3].copy(),core)
    keep=np.clip(M*1.0,0,1)[...,None]; edge=np.where(((core>0) if er>3 or avoid is not None else (M>.97))[...,None],src[...,:3],col)
    if grow is not None: a=np.maximum(np.clip(a+grow,0,1),shut(np.clip(a+grow,0,1))*A)
    out[n]=np.dstack([np.clip(edge,0,255),np.clip(a,0,1)*255]); return out[n]
shut=lambda a: cv2.GaussianBlur(cv2.morphologyEx((a>.5).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((7,7))).astype(np.float32),(3,3),0)
under=lambda *n: np.clip(sum(m[x] for x in n),0,1)*A
near=lambda k,d: cv2.GaussianBlur(cv2.dilate((m[k]>.5).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(d,d))).astype(np.float32),(5,5),0)
for n in ['armR','armL','footL']: layer(n,er=5)
for n in ['star','footR']: layer(n)
layer('capeR'); layer('collar',grow=near('collar',25)*under('capeR')); layer('capeL',grow=near('capeL',41)*under('body','footL')*(np.arange(HH)[:,None]<585)*(np.arange(WW)<175))
hg=near('head',61)*under('collar','star','capeR')*poly([(238,790),(290,842),(420,825),(560,830),(680,790),(800,740),(866,660),(850,500),(250,600)]); ha=wide(['collar','capeR'],15); layer('head',grow=hg,avoid=ha)
layer('tail',grow=near('tail',61)*under('capeR','collar'))
# 身體：只拿乾淨的肚皮當顏色來源，星星的光暈和陰影不要抹進去
warm=1
clean=(warm*cv2.erode((m['body']*A>.97).astype(np.uint8),np.ones((3,3)))*(1-cv2.dilate((np.maximum.reduce([m['star'],m['collar'],m['capeR'],m['armR'],m['armL']])>.3).astype(np.uint8),np.ones((25,25))))).astype(np.float32)
bg=bs*under('armR','armL','star','footL','footR','collar','capeR','body','capeL'); fill=cv2.GaussianBlur(diffuse(I[...,:3].copy(),clean),(0,0),5)
yy,xx=np.mgrid[:HH,:WW]; d=np.clip(np.hypot(xx-285,yy-465)/115,0,1)[...,None]; chest=np.array([255,206,128])*(1-d)+np.array([236,205,190])*d; chest=chest*(1-.16*np.clip((430-yy)/60,0,1)[...,None])
cm=cv2.GaussianBlur(cv2.dilate((np.maximum.reduce([m['armR'],m['armL'],m['star'],m['collar']])>.5).astype(np.uint8),np.ones((5,5))).astype(np.float32),(9,9),0)
cm=(cm*np.clip((xx-165)/25,0,1)*np.clip((425-xx)/25,0,1)*np.clip((560-yy)/40,0,1))[...,None]; fill=fill*(1-cm)+chest*cm
# 右側腰：披風後面是藍色的背，不是肚皮
bk=(np.clip((xx-392-(yy-440)*-.05)/26,0,1)*np.clip((yy-395)/40,0,1)*np.clip((cv2.GaussianBlur(cv2.dilate((m['capeR']>.3).astype(np.uint8),np.ones((13,13))).astype(np.float32),(13,13),0)),0,1))[...,None]
fill=fill*(1-bk)+np.array([44,84,160])*bk
v=cv2.erode((m['body']*A>.97).astype(np.uint8),np.ones((3,3))).astype(np.float32); v=cv2.GaussianBlur(v*(1-wide(['armR','armL','star','collar','footL','footR','capeR','capeL'],11)),(9,9),0)[...,None]
out['body']=np.dstack([I[...,:3]*v+fill*(1-v),np.maximum(np.clip(bg+m['body']*A*(1-bs),0,1),shut(np.clip(bg+m['body']*A,0,1))*A)*255])
out['body'][...,3]*=np.maximum(cv2.dilate(bs,np.ones((3,3))),0)
out['body'][...,3]=solid(out['body'][...,3]/255)*255
if __name__=='__main__':
    im=lambda a: Image.fromarray(a.astype(np.uint8),'RGBA')
    for k,v in out.items(): im(v).save(f'/tmp/{k}.png'); im(v).save(P+f'shark-1-part-{k}.webp',quality=90,method=6)
    for k in ['happy','sad']:
        s=load(f'shark-1-{k}.webp'); layer('head',s,hg,avoid=ha); im(out['head']).save(P+f'shark-1-part-head-{k}.webp',quality=90,method=6)
        d=np.abs(s-I)[...,:3].max(2)*(1-near('head',9)); print(k,'改變在頭以外的像素',int((d*A>40).sum()))
    ks=['tail','capeL','body','footR','head','collar','capeR','star','footL','armL','armR']; o=Image.new('RGBA',(6*300,2*366),'#a34a6a')
    for i,k in enumerate(ks):
        q=Image.open(f'/tmp/{k}.png').resize((300,366)); o.paste(q,(i%6*300,i//6*366),q)
    c=Image.new('RGBA',(WW,HH))
    for k in ks: c.alpha_composite(Image.open(f'/tmp/{k}.png'))
    q=c.resize((300,366)); o.paste(q,(5*300,366),q); o.convert('RGB').save('/tmp/parts.png')
