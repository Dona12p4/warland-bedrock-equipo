"""Solo calcula poses desde R9; no modifica recursos ni servidor. Ángulo en grados."""
import math,json,argparse
D=math.pi/180
mul=lambda a,b:[[sum(a[i][k]*b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
rx=lambda d:[[1,0,0],[0,math.cos(d*D),-math.sin(d*D)],[0,math.sin(d*D),math.cos(d*D)]]
ry=lambda d:[[math.cos(d*D),0,math.sin(d*D)],[0,1,0],[-math.sin(d*D),0,math.cos(d*D)]]
rz=lambda d:[[math.cos(d*D),-math.sin(d*D),0],[math.sin(d*D),math.cos(d*D),0],[0,0,1]]
def pose(angle,up=0,near=0):
 base=mul(rz(-28.07),mul(ry(-10.95),rx(-105.12)))
 # El mango local [0,1,1] pasa a +Z tras scythe_art Rx(45).
 # Multiplicar a la derecha gira alrededor de ESE eje, sin cambiarlo.
 m=mul(base,rz(angle))
 bb=[math.atan2(m[2][1],m[2][2])/D,math.asin(-m[2][0])/D,math.atan2(m[1][0],m[0][0])/D]
 err=max(abs(m[i][2]-base[i][2]) for i in range(3))
 return dict(giro_mango=angle,rotation=[round(-bb[0],2),round(-bb[1],2),round(bb[2],2)],position=[round(v+up*u+near*n,3) for v,u,n in zip([.66,2.19,.86],[-.640856,.735679,-.219271],[-.707107,-.454519,.541675])],scale=[.8,.8,.8],error_eje_sin_redondear=err)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('giro',type=float);p.add_argument('--subir',type=float,default=0);p.add_argument('--acercar',type=float,default=0);a=p.parse_args();print(json.dumps(pose(a.giro,a.subir,a.acercar),indent=2))
