// Depth raster for numeric mesh submissions. The Python caller checks all face ranges and group offsets.
// Work in local coordinates, keeping the winning object's identity at each pixel.
#include <cmath>
#include <algorithm>
#include <vector>
using namespace std;
struct V{float x,y,z;};
// Clip in camera space before perspective division. A near-plane intersection of a large
// ground or wall polygon can otherwise project thousands of screen widths off the sensor.
// The resulting loss of precision creates a grid of false, near-camera fragments.
struct D{double x,y,z;};
inline void clip(D* q,int& n,double ax,double ay,double az,double offset){
 D next[12];int count=0;
 for(int i=0;i<n;i++){
  D a=q[i],b=q[(i+1)%n];
  const double da=a.x*ax+a.y*ay+a.z*az+offset;
  const double db=b.x*ax+b.y*ay+b.z*az+offset;
  if(da>=0)next[count++]=a;
  if((da<0)!=(db<0)){
   double t=da/(da-db);
   next[count++]={a.x+t*(b.x-a.x),a.y+t*(b.y-a.y),a.z+t*(b.z-a.z)};
  }
 }
 n=count;copy_n(next,n,q);
}
inline V point(const float* m, V p){
 return {m[0]*p.x+m[1]*p.y+m[2]*p.z+m[3],m[4]*p.x+m[5]*p.y+m[6]*p.z+m[7],m[8]*p.x+m[9]*p.y+m[10]*p.z+m[11]};
}
inline V sub(V p,V q){return {p.x-q.x,p.y-q.y,p.z-q.z};}
inline V cross(V p, V q){return {p.y*q.z-p.z*q.y,p.z*q.x-p.x*q.z,p.x*q.y-p.y*q.x};}
extern "C" int trace(int N,int K,int W,int H,float f,float nearz,const V* pts,const int* faces,const int* offsets,const float* obj,int* ids,float* depth){
 long long work=0;
 vector<V> v(K);
 for(int k=0;k<N;k++){
  const float*m=obj+12*k;
  if(!isfinite(m[0]))continue;
  int l=offsets[2*k],r=offsets[2*k+2];
  for(int i=l;i<r;i++)v[i]=point(m,pts[i]);
  for(int t=offsets[2*k+1];t<offsets[2*k+3];t++){
   auto g=faces+3*t;
   V a[]={v[g[0]],v[g[1]],v[g[2]]},poly[12];int n=0;
   if(max({a[0].z,a[1].z,a[2].z})<nearz)continue;
   if(f>0){
    // Fast path retains the original projection for well-conditioned small triangles.
    bool clipped=false;
    for(auto p:a)if(p.z<nearz || abs(p.x)*f>W*p.z || abs(p.y)*f>H*p.z){clipped=true;break;}
    if(clipped){
     D q[12];n=3;for(int j=0;j<3;j++)q[j]={a[j].x,a[j].y,a[j].z};
     clip(q,n,0,0,1,-nearz);clip(q,n,f,0,W*.5+1,0);clip(q,n,-f,0,W*.5+1,0);
     clip(q,n,0,f,H*.5+1,0);clip(q,n,0,-f,H*.5+1,0);
     if(n<3)continue;
     for(int j=0;j<n;j++)poly[j]={float(q[j].x),float(q[j].y),float(q[j].z)};
    }else{copy_n(a,3,poly);n=3;}
   }else if(min({a[0].z,a[1].z,a[2].z})>=nearz){copy_n(a,3,poly);n=3;}
   else{
    D q[12];n=3;for(int j=0;j<3;j++)q[j]={a[j].x,a[j].y,a[j].z};
    clip(q,n,0,0,1,-nearz);if(n<3)continue;
    for(int j=0;j<n;j++)poly[j]={float(q[j].x),float(q[j].y),float(q[j].z)};
   }
   for(int j=0;j<n;j++){V &p=poly[j];if(f>0)p.z=1/p.z; const float mul=f>0?p.z*f:-f; p.x=p.x*mul+W*.5f-.5f;p.y=p.y*mul+H*.5f-.5f;}
   for(int j=1;j+1<n;j++){
    V p=poly[0],q=poly[j],b=poly[j+1];
    int x0=max(0,int(ceil(min({p.x,q.x,b.x})))),x1=min(W-1,int(floor(max({p.x,q.x,b.x}))));
    int y0=max(0,int(ceil(min({p.y,q.y,b.y})))),y1=min(H-1,int(floor(max({p.y,q.y,b.y}))));
    if(x0>x1||y0>y1)continue;
    float den=(q.x-p.x)*(b.y-p.y)-(b.x-p.x)*(q.y-p.y);
    if(abs(den)<1e-10)continue;
    float inv=1/den;
    work+=1LL*(x1-x0+1)*(y1-y0+1);
    if(work>260000000LL)return 1;
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
     float u=((x-p.x)*(b.y-p.y)-(b.x-p.x)*(y-p.y))*inv,v=((q.x-p.x)*(y-p.y)-(x-p.x)*(q.y-p.y))*inv;
     if(u< -1e-6f||v< -1e-6f||u+v>1.000001f)continue;
     float z=((1-u-v)*p.z+u*q.z+v*b.z);if(f>0)z=1/z;
     int i=y*W+x;
     if(z<depth[i]){
      depth[i]=z;ids[i]=k;
     }
    }
   }
  }
 }
 return 0;
}
