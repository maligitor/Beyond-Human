// Small offline diffuse light baker for Beyond Human. Compile with C++17 and OpenMP.
// The hierarchy is temporary. No ray tracing, shadow maps, or light sources run on the headset.
#include <algorithm>
#include <cassert>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <limits>
#include <vector>
#include <omp.h>
using namespace std;
using U=uint32_t;
using byte8=uint8_t;
constexpr float PI=3.141592654f;
struct V {
    float x=0,y=0,z=0;
    V()=default;
    V(float a,float b,float c):x(a),y(b),z(c){}
    float& operator[](int i) {return (&x)[i];}
    float operator[](int i)const{return (&x)[i];}
    V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
    V operator*(float s)const{return {x*s,y*s,z*s};}
    V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
    V& operator+=(V b){ x+=b.x;y+=b.y;z+=b.z;return *this;}
};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
float len(V a){return sqrtf(dot(a,a));}
V unit(V a){return a*(1.f/max(.000001f,len(a)));}
V vmin(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V vmax(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
V mix(V a,V b,float t){return a*(1-t)+b*t;}
struct Vertex { V p,n,albedo;float mat,u,v; };
struct Face {U a,b,c,casts;};
struct Light { V p,col;float range; };
struct Chart { V p,u,v;int x,y,w,h; };
struct RGB {byte8 r,g,b;};
struct Tri {V a,e1,e2,cen;U id;};
struct Node {
    V lo={1e6f,1e6f,1e6f}, hi={-1e6f,-1e6f,-1e6f};
    int start=0,end=0,left=-1,right=-1,axis=0;
    void expand(V p){lo=vmin(lo,p);hi=vmax(hi,p);}
    float area()const{V s=hi-lo;return s.x*(s.y+s.z)+s.y*s.z;}
};
struct Hit {float t;float u=0,v=0;int face=-1;};
vector<Vertex> verts;
vector<Face> faces;
vector<Chart> charts;
vector<Light> lamps;
vector<Tri> tris;
vector<Node> nodes;
vector<RGB> baked,atlas;
vector<byte8> leafAlpha;
int N,quality;
int build(int first,int last){
    int i=nodes.size();nodes.emplace_back();Node n,centres;
    n.start=first;n.end=last;
    for(int k=first;k<last;k++){
        const Tri &t=tris[k];n.expand(t.a);n.expand(t.a+t.e1);n.expand(t.a+t.e2);centres.expand(t.cen);
    }
    if(last-first>6){
        V d=centres.hi-centres.lo;
        int axis=d.x>d.y?0:1;if(d.z>d[axis])axis=2;
        if(d[axis]>.0001f){
            n.axis=axis;
            float p=(centres.lo[axis]+centres.hi[axis])*.5f;
            int mid=partition(tris.begin()+first,tris.begin()+last,[axis,p](const Tri&t){return t.cen[axis]<p;})-tris.begin();
            if(mid>first&&mid<last){n.left=build(first,mid);n.right=build(mid,last);}
        }
    }
    nodes[i]=n;return i;
}
template<bool early> Hit ray(V a,V d,float limit){
    const V inv(1.f/(abs(d.x)<1e-8f?1e-8f:d.x),1.f/(abs(d.y)<1e-8f?1e-8f:d.y),1.f/(abs(d.z)<1e-8f?1e-8f:d.z));
    Hit hit{limit};int stack[96];int top=0;
    stack[top++]=0;
    while(top){
        const Node &n=nodes[stack[--top]];
        V near=(n.lo-a)*inv,far=(n.hi-a)*inv;
        V lo=vmin(near,far),hi=vmax(near,far);
        if(max(max(lo.x,lo.y),max(lo.z,0.f))>min(min(hi.x,hi.y),min(hi.z,hit.t))+.00001f)continue;
        if(n.left>=0){
            const bool neg=d[n.axis]<0;
            stack[top++]=neg?n.left:n.right;stack[top++]=neg?n.right:n.left;continue;
        }
        for(int i=n.start;i<n.end;++i){
            const Tri &t=tris[i];
            const V h=cross(d,t.e2);
            float det=dot(t.e1,h);
            if(abs(det)<1e-10f)continue;
            float f=1.f/det;
            const V s=a-t.a;const float u=f*dot(s,h);
            if(u<0||u>1)continue;
            const V q=cross(s,t.e1);const float v=f*dot(d,q);
            if(v<0||u+v>1)continue;
            const float distance=f*dot(t.e2,q);
            if(distance<.0007f||distance>hit.t)continue;
            const Face &surface=faces[t.id];
            if(surface.casts==2) {
                const Vertex &a=verts[surface.a], &b=verts[surface.b], &c=verts[surface.c];
                int mx=clamp(int((-a.u*(1-u-v)-b.u*u-c.u*v)*512.f),0,511);
                int my=clamp(int((a.v*(1-u-v)+b.v*u+c.v*v)*512.f),0,511);
                if(leafAlpha[my*512+mx]<130)continue;
            }
            hit={distance,u,v,(int)t.id};
            if(early)return hit;
        }
    }
    return hit;
}
thread_local U rng=19;
float noise(){ rng=rng*1664525u+1013904223u;return float(rng>>8)*(1.f/16777216.f); }
const V sun=unit({-.55f,.67f,.50f});
const V sunlight={1.88f,1.63f,1.36f};
const V sunX=unit(cross(sun,{0,1,0})),sunY=cross(sun,sunX);
const V white={1,1,1};
byte8 toByte(float x){return byte8(clamp(x*255.f+.5f,0.f,255.f));}
RGB encode(V v){return {toByte(.5f*sqrtf(v.x)),toByte(.5f*sqrtf(v.y)),toByte(.5f*sqrtf(v.z))};}
V decode(RGB c){return V(c.r*c.r,c.g*c.g,c.b*c.b)*(4.f/65025.f);}
V ambient(V p,V n,int count){
    const V axis=unit(cross(abs(n.y)<.94f?V{0,1,0}:V{0,0,1},n)),axis2=cross(n,axis);
    V sum;
    float angle=noise()*2*PI;
    for(int i=0;i<count;i++){
        const float v=(i+noise())/count, r=sqrtf(v);
        angle+=2.39996323f;
        const V d=n*sqrtf(1-v)+(axis*cosf(angle)+axis2*sinf(angle))*r;
        Hit hit=ray<false>(p,d,8.2f);
        const V sky=V(.36f,.52f,.72f)*(.57f+.43f*max(d.y,0.f));
        if(hit.face<0){sum+=d.y>-.04f?sky:V(.23f,.24f,.24f);continue;}
        const Face &f=faces[hit.face];
        const Vertex &a=verts[f.a];
        const float t=hit.t;
        const float spread=t/(.45f+t);
        const V kd=a.albedo;
        V bounced=V(.093f,.118f,.14f)+kd*V(.18f,.19f,.2f);
        V hn=a.n*(1-hit.u-hit.v)+verts[f.b].n*hit.u+verts[f.c].n*hit.v;
        const float cosSun=dot(hn,sun);
        if(cosSun>.03f&&dot(hn,d)<0&&t<5.8f){
            bool blocked=ray<true>(p+d*t+hn*.012f,sun,24.f).face>=0;
            if(!blocked)bounced+=kd*sunlight*(.5f*cosSun);
        }
        sum+=bounced*(.14f+.86f*spread);
    }
    V total=sum*(1.f/max(count,1))+V(.041f,.054f,.069f);
    for(const Light &l:lamps) {
        V to=l.p-p;float d2=dot(to,to);if(d2>l.range*l.range)continue;
        float d=sqrtf(d2);
        float facing=dot(n,to)/max(.025f,d);if(facing<-.18f)continue;
        float gain=(1.f-d/l.range);
        float shadow=1;
        if(d>.07f&&ray<true>(p,to*(1.f/d),d-.06f).face>=0)shadow=.095f;
        total+=l.col*(shadow*(.17f+.83f*max(facing,0.f))*gain*gain/(.6f+d2*.28f));
    }
    return total;
}
V direct(V p,V n,int cnt,float spread){
    float f=dot(n,sun);if(f<=.001f)return {};
    int visible=0;
    float alpha=noise()*PI*2;
    for(int i=0;i<cnt;i++){
        float r=cnt==1?0:spread*sqrtf((i+.45f)/cnt);alpha+=2.39996323f;
        V d=sun+(sunX*cosf(alpha)+sunY*sinf(alpha))*r;
        if(ray<true>(p,d,38.f).face<0)visible++;
    }
    return sunlight*(f*visible/cnt);
}
void bakePatch(Chart c,int id){
    // Render an extra gutter of duplicated texels so sampling never leaks into adjacent charts.
    const V n=unit(cross(c.u,c.v));
    int w=c.w,h=c.h;
    vector<V> ao(w*h),day(w*h),tmp(w*h);
    for(int j=0;j<h;j++)for(int i=0;i<w;i++){
        int idx=j*w+i;
        rng=idx*127127+id*473737+67;
        float x=clamp(float(i)/(w-1),.003f/len(c.u),1-.003f/len(c.u));
        float y=clamp(float(j)/(h-1),.003f/len(c.v),1-.003f/len(c.v));
        V p=c.p+c.u*x+c.v*y+n*.007f;
        ao[idx]=ambient(p,n,quality==0?2:quality==1?7:16);
        day[idx]=direct(p,n,quality==0?1:quality==1?3:7,.0075f);
    }
    for(int pass=0;pass<4;pass++){
        bool vertical=pass%2;
        int step=vertical?w:1;
        for(int j=0;j<h;j++)for(int i=0;i<w;i++){
            int k=vertical?j:i,lim=vertical?h:w,idx=j*w+i;
            tmp[idx]=ao[idx]*.46f+ao[k?idx-step:idx]*.27f+ao[k<lim-1?idx+step:idx]*.27f;
        }
        swap(ao,tmp);
    }
    for(int j=-1;j<=h;j++)for(int i=-1;i<=w;i++){
        int u=clamp(i,0,w-1),v=clamp(j,0,h-1),idx=v*w+u;
        V s=day[idx]*.6f+day[u?idx-1:idx]*.1f+day[u<w-1?idx+1:idx]*.1f+day[v?idx-w:idx]*.1f+day[v<h-1?idx+w:idx]*.1f;
        atlas[(c.y+j)*N+c.x+i]=encode(ao[idx]+s);
    }
}
V probe(V origin,V d){
    Hit t=ray<false>(origin,d,50.f);
    if(t.face<0)return mix({.95f,1.08f,1.15f},{.33f,.6f,.96f},clamp(d.y,0.f,1.f));
    auto f=faces[t.face];auto &a=verts[f.a],&b=verts[f.b],&c=verts[f.c];
    float w=1-t.u-t.v;
    V light;
    if(a.u>0) {
        int x=clamp(int((w*a.u+b.u*t.u+c.u*t.v)*N),0,N-1);
        int y=clamp(int((w*a.v+b.v*t.u+c.v*t.v)*N),0,N-1);
        light=decode(atlas[y*N+x]);
    }else light=decode(baked[f.a])*w+decode(baked[f.b])*t.u+decode(baked[f.c])*t.v;
    return light*a.albedo;
}
template<class T> void readMany(ifstream &io,vector<T>& v,int n){
    v.resize(n);io.read((char*)v.data(),n*sizeof(T));if(!io)throw runtime_error("Bad input");
}
int main(int argc,char**argv){
    if(argc!=4){cerr<<"Usage: bake mesh.raw baked.raw quality[0..2]\n";return 1;}
    quality=atoi(argv[3]);double start=omp_get_wtime();
    ifstream io(argv[1],ios::binary);U hdr[5];io.read((char*)hdr,sizeof(hdr));if(!io)return 2;
    N=hdr[4];
    readMany(io,verts,hdr[0]);readMany(io,faces,hdr[1]);readMany(io,charts,hdr[2]);readMany(io,lamps,hdr[3]);readMany(io,leafAlpha,512*512);
    baked.resize(verts.size(),{128,128,128});atlas.resize(N*N);
    for(U i=0;i<faces.size();i++)if(faces[i].casts){
        auto f=faces[i];auto a=verts[f.a].p,b=verts[f.b].p,c=verts[f.c].p;
        tris.push_back({a,b-a,c-a,(a+b+c)*(1.f/3),i});
    }
    build(0,tris.size());
    cerr<<"BVH "<<tris.size()<<" tris, "<<charts.size()<<" patches, "<<lamps.size()<<" lights\n";
    #pragma omp parallel for schedule(dynamic,256)
    for(int k=0;k<int(verts.size());k++){
        const Vertex& a=verts[k];if(a.u>0||a.mat==4||a.mat==8)continue;
        rng=k*7979+373734;
        V p=a.p+a.n*.004f;
        baked[k]=encode(ambient(p,a.n,quality==0?4:quality==1?14:32)+direct(p,a.n,quality==0?1:4,.008f));
    }
    cerr<<"Props "<<omp_get_wtime()-start<<" s\n";
    #pragma omp parallel for schedule(dynamic,1)
    for(int i=0;i<int(charts.size());i++)bakePatch(charts[i],i);
    cerr<<"Light map "<<omp_get_wtime()-start<<" s\n";
    ofstream out(argv[2],ios::binary);
    out.write((char*)baked.data(),baked.size()*3);out.write((char*)atlas.data(),atlas.size()*3);
    // Box-projected, distant, low-frequency reflection probes, anchored in each room.
    const V origins[]={{-2.8f,1.9f,3.3f},{0,1.9f,-12.5f},{12.5f,1.9f,0},{0,1.9f,12.5f},{-12.5f,1.9f,0}};
    for(V origin:origins){
        vector<RGB> pix(512*256);
        #pragma omp parallel for schedule(dynamic,8)
        for(int y=0;y<256;y++)for(int x=0;x<512;x++){
            float lon=((x+.5f)/512-.5f)*PI*2,lat=(.5f-(y+.5f)/256)*PI;
            V rgb=probe(origin,{cosf(lon)*cosf(lat),sinf(lat),sinf(lon)*cosf(lat)});
            pix[y*512+x]=encode(rgb);
        }
        out.write((char*)pix.data(),pix.size()*3);
    }
    cerr<<"Total "<<omp_get_wtime()-start<<" s\n";
}
