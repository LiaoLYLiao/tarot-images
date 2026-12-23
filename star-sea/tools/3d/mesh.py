import numpy as np, json, base64
from skimage.measure import marching_cubes
L=lambda v:np.linalg.norm(v,axis=-1)
def ell(p,c,r):
    q=(p-np.array(c))/np.array(r); k0=L(q); k1=L(q/np.array(r)); return k0*(k0-1)/np.maximum(k1,1e-6)
def cone(p,a,b,ra,rb,flat=(1,1,1)):
    f=np.array(flat); a=np.array(a,float);b=np.array(b,float); pa=(p-a); ba=b-a; t=np.clip((pa@ba)/(ba@ba),0,1); d=(pa-t[...,None]*ba)*f; return L(d)-(ra+(rb-ra)*t)
def su(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def chain(p,pts,rs,k=.06,flat=(1,1,1)):
    d=None
    for i in range(len(pts)-1):
        e=cone(p,pts[i],pts[i+1],rs[i],rs[i+1],flat); d=e if d is None else su(d,e,k)
    return d
# 關節（休息姿勢）
J={'hips':(0,.28,0),'spine':(0,.5,0),'head':(0,.78,0),'fin':(0,1.72,-.02),
'armL':(-.33,.6,.04),'foreL':(-.55,.5,.08),'armR':(.33,.6,.04),'foreR':(.55,.5,.08),
'legL':(-.19,.17,.03),'legR':(.19,.17,.03),'tail1':(0,.26,-.28),'tail2':(.22,.24,-.56),'tail3':(.7,.42,-0.85),'tail4':(.88,.86,-0.79)}
P={'hips':-1,'spine':'hips','head':'spine','fin':'head','armL':'spine','foreL':'armL','armR':'spine','foreR':'armR','legL':'hips','legR':'hips','tail1':'hips','tail2':'tail1','tail3':'tail2','tail4':'tail3'}
N=list(J)
def parts(p):
    d={}
    head=su(ell(p,(0,1.17,0),(.77,.55,.62)),ell(p,(-.01,1.42,-.02),(.52,.42,.46)),.22); head=su(head,ell(p,(0,1.0,.36),(.44,.24,.3)),.16)
    d['head']=head
    d['fin']=chain(p,[(-.02,1.62,.0),(.03,1.86,-.04),(.13,2.04,-.08),(.27,2.1,-.12),(.37,2.02,-.15),(.385,1.93,-.16)],[.3,.215,.15,.105,.065,.03],.09,(1,1,1.25))
    d['hips']=ell(p,(0,.33,0),(.42,.36,.38)); d['spine']=ell(p,(0,.55,0),(.36,.34,.33))
    for s,n in((-1,'L'),(1,'R')):
        d['arm'+n]=cone(p,(s*.3,.61,.03),(s*.55,.5,.08),.125,.135); d['fore'+n]=su(cone(p,(s*.55,.5,.08),(s*.84,.37,.13),.135,.125,(1,1,1.15)),cone(p,(s*.75,.46,.14),(s*.78,.52,.18),.055,.045),.05)
        d['leg'+n]=su(cone(p,(s*.19,.16,.03),(s*.22,-.02,.05),.16,.15),ell(p,(s*.23,-.09,.13),(.155,.11,.22)),.08)
    d['tail1']=cone(p,(0,.27,-.22),(.22,.22,-.52),.27,.22); d['tail2']=chain(p,[(.22,.22,-.52),(.46,.26,-0.83),(.7,.42,-0.85)],[.22,.19,.16],.12); d['tail3']=chain(p,[(.7,.42,-0.85),(.84,.62,-0.83),(.88,.86,-0.79)],[.16,.125,.09],.1)
    fl=(1,1,1.0)
    a=chain(p,[(.88,.86,-0.79),(.8,1.04,-0.77),(.64,1.17,-0.76),(.46,1.23,-0.75),(.28,1.3,-0.74)],[.09,.15,.15,.10,.02],.09,(1,1,1.5)); b=chain(p,[(.88,.86,-0.79),(1.0,1.06,-0.77),(1.14,1.27,-0.76),(1.2,1.48,-0.75),(1.15,1.72,-0.74)],[.09,.15,.15,.10,.02],.09,(1,1,1.5))
    q=p.copy(); d['tail4']=su(a,b,.09)
    return d
def total(d):
    b=su(d['hips'],d['spine'],.15)
    for n in 'LR': b=su(b,su(d['arm'+n],d['fore'+n],.05),.07); b=su(b,d['leg'+n],.08)
    t=su(su(d['tail1'],d['tail2'],.12),su(d['tail3'],d['tail4'],.07),.1); b=su(b,t,.12)
    return np.minimum(b, su(d['head'],d['fin'],.12)) if False else su(b,su(d['head'],d['fin'],.12),.03)
S=.034; ax=[np.arange(a,b,S) for a,b in((-1,1.45),(-.32,2.32),(-1.12,.75))]
G=np.stack(np.meshgrid(*ax,indexing='ij'),-1); V=total(parts(G))
v,f,_,_=marching_cubes(V,0,spacing=(S,)*3); v+=np.array([a[0] for a in ax])
e=.004; n=np.stack([total(parts(v+np.eye(3)[i]*e))-total(parts(v-np.eye(3)[i]*e)) for i in range(3)],-1); n/=L(n)[:,None]; v-=n*total(parts(v))[:,None]
if np.einsum('ij,ij->i',np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),n[f[:,0]]).mean()<0: f=f[:,::-1]
d=parts(v); D=np.stack([d[k] for k in N],-1); sig=np.array([.05 if k not in('head','fin') else .03 for k in N]) if False else np.array([.09 if 'tail' in k else .055 if k not in('head','fin') else .03 for k in N]); W=np.exp(-np.maximum(D-D.min(1,keepdims=True),0)/sig)
for i,k in enumerate(N):  # 頭和身體在脖子附近才混
    if k=='fin': W[:,i]*=np.clip((v[:,1]-1.72)/.25,0,1)
idx=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,idx,1); w/=w.sum(1,keepdims=True)
part=np.where(np.isin(idx[:,0],[2,3]),0,np.where(np.isin(idx[:,0],[0,1]),1,np.where(idx[:,0]>=10,3,2)))
b=lambda a:base64.b64encode(a.tobytes()).decode()
out=dict(names=N,joints=[J[k] for k in N],parent=[-1 if P[k]==-1 else N.index(P[k]) for k in N],pos=b(np.round(v*10000).astype('<i2')),nor=b(np.round(n*127).astype('i1')),idx=b(f.astype('<u2')),si=b(idx.astype('u1')),sw=b(np.round(w*255).astype('u1')),part=b(part.astype('u1')))
json.dump(out,open('mesh.json','w')); print(len(v),len(f),len(json.dumps(out)))
