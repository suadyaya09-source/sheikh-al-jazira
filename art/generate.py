"""Run with Blender in background in project directory. Entirely seeded, no external assets."""
import bpy, math, random, os, numpy as np, struct, zlib
from math import sin, cos, pi
from mathutils import Vector, noise
random.seed(1215)
rng=np.random.default_rng(1800)
out=os.path.abspath("public")
bpy.ops.wm.read_factory_settings(use_empty=True)
def rgbahex(c):
    return tuple((v/255)**2.2 for v in c)+(1.,)
for k in range(6):
    n=32 if k<4 else 12
    rng2=random.Random(945*k)
    levels=[]
    h=0
    while h<.92:
        levels.append((h,1.0))
        h+=rng2.uniform(.085,.22) if k<4 else .38
        levels.append((h-.016,rng2.uniform(.91,1.05)))
        levels.append((h-.01,rng2.uniform(.77,.96)))
    levels.extend([(h+.035,.87),(h+.09,.67),(h+.14,.27)])
    verts=[]; faces=[]; colors=[]
    phase=random.random()*6
    for j,(l,r) in enumerate(levels):
        z=l/(h+.14)
        v=rng2.uniform(.86,1.09)
        tint=rng2.choice([(175,95,58),(201,133,80),(195,127,84),(168,101,73),(199,148,102)]) if k<4 else (169,114,83)
        for i in range(n):
            a=i*2*pi/n
            rr=(1+.12*cos(a*3+phase)+.07*sin(a*7-phase)+.035*sin(a*16+phase))
            rr*=r*(1-.33*z)+.07*noise.noise(Vector((cos(a)*5,sin(a)*5,l*3)))
            if k>=4:rr=rr*(.9+random.random()*.16)
            verts.append((rr*cos(a)+.1*l,rr*sin(a),z-.06+.047*sin(a*3+phase)+.025*cos(a*8)+.08*sin(a)*l))
            b=v*(.85+.12*cos(a*6-phase)+.12*random.random())*(1 if j%3!=2 else .8)
            colors.append(rgbahex([x*b for x in tint]))
            if j:
                p=j*n+i;q=j*n+(i+1)%n
                faces.extend([(p-n,q-n,q),(q,p,p-n)])
    faces.append(tuple(range(len(verts)-n,len(verts))))
    mesh=bpy.data.meshes.new('Cliff'+str(k))
    mesh.from_pydata(verts,[],faces);mesh.update()
    ca=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    for i,c in enumerate(colors): ca.data[i].color=c
    obj=bpy.data.objects.new('rock'+str(k),mesh)
    bpy.context.collection.objects.link(obj)
bpy.ops.export_scene.gltf(filepath=os.path.join(out,"wadi.glb"),export_format="GLB",export_vertex_color="ACTIVE",export_all_vertex_colors=True,export_materials="NONE")
# Tileable wind ripples, fBm colour variation and a derived tangent-space normal field.
def png(name,pix):
    def chunk(t,d):return struct.pack('!I',len(d))+t+d+struct.pack('!I',zlib.crc32(t+d))
    with open(os.path.join(out,name),'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!IIBBBBB',N,N,8,2,0,0,0)))
        f.write(chunk(b'IDAT',zlib.compress(b''.join([b'\0'+r.tobytes() for r in np.clip(pix,0,255).astype('uint8')]))))
        f.write(chunk(b'IEND',b''))
N=1024
u=np.fft.fftfreq(N)*N
freq=u**2+u[:,None]**2
def layer(w):
    a=np.fft.ifft2(np.fft.fft2(rng.normal(size=(N,N)))*np.exp(-freq/(w*w))).real
    return (a-a.mean())/a.std()
x,y=np.mgrid[:N,:N]*2*pi/N
grain=layer(620)
r=sin if False else np.sin
ridged=(.5+.5*r(x*23+6*y+1.5*layer(3)+.42*layer(7)))**3
macro=layer(5)
d=ridged*(.45+.22*macro)
q=macro*4+layer(23)*4+layer(140)*3+grain*6+d*18
png('sand.png',np.stack([214+q,167+q,116+q],axis=-1))
a=d*9+grain*.071+layer(28)*.45+layer(160)*.09
dx,dy=[(np.roll(a,1,i)-np.roll(a,-1,i))*.53 for i in (1,0)]
normal=np.stack([dx,-dy,np.ones_like(dx)],axis=-1)
png('wind.png',128+127*normal/np.linalg.norm(normal,axis=-1,keepdims=True))

