// أي مثلثات تُرى من الخارج؟ إسقاط متعامد من جهات كثيرة مع مخزن عمق. gcc -O3 -march=native -ffast-math -shared -fPIC
#include <math.h>
#include <stdlib.h>
#include <string.h>
// P: n*9، dirs: k*3 (من السيارة إلى العين)، hits: عدد البكسلات الظاهرة لكل مثلث؛ id لو طلبت الصورة الأخيرة (w*h)
void seen(const float *P, int n, const float *D, int k, float res, int w, int h, int *hits, int *id, float *zb) {
  for (int q = 0; q < k; q++) {
    float dx = D[q*3], dy = D[q*3+1], dz = D[q*3+2], l = sqrtf(dx*dx+dy*dy), ux, uy, uz = 0; if (l < 1e-3f) { ux = 1; uy = 0; } else { ux = -dy/l; uy = dx/l; }
    float vx = dy*uz - dz*uy, vy = dz*ux - dx*uz, vz = dx*uy - dy*ux;
    for (int i = 0; i < w*h; i++) { id[i] = -1; zb[i] = -1e9f; }
    for (int t = 0; t < n; t++) {
      float X[3], Y[3], Z[3]; for (int c = 0; c < 3; c++) { const float *p = P + t*9 + c*3; float z0 = p[2] - 1.f; X[c] = (p[0]*ux + p[1]*uy + z0*uz)/res + w*.5f; Y[c] = h*.5f - (p[0]*vx + p[1]*vy + z0*vz)/res; Z[c] = p[0]*dx + p[1]*dy + z0*dz; }
      float a = (X[1]-X[0])*(Y[2]-Y[0]) - (X[2]-X[0])*(Y[1]-Y[0]); if (fabsf(a) < 1e-6f) continue; float ia = 1/a;
      int x0 = (int)ceilf(fminf(X[0], fminf(X[1], X[2])) - .5f), x1 = (int)floorf(fmaxf(X[0], fmaxf(X[1], X[2])) - .5f), y0 = (int)ceilf(fminf(Y[0], fminf(Y[1], Y[2])) - .5f), y1 = (int)floorf(fmaxf(Y[0], fmaxf(Y[1], Y[2])) - .5f);
      if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= w) x1 = w-1; if (y1 >= h) y1 = h-1;
      for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float px = x+.5f, py = y+.5f, b = ((px-X[0])*(Y[2]-Y[0]) - (X[2]-X[0])*(py-Y[0]))*ia, c = ((X[1]-X[0])*(py-Y[0]) - (px-X[0])*(Y[1]-Y[0]))*ia; if (b < 0 || c < 0 || b + c > 1) continue; float z = Z[0] + b*(Z[1]-Z[0]) + c*(Z[2]-Z[0]); int o = y*w+x; if (z > zb[o]) { zb[o] = z; id[o] = t; } }
    }
    for (int i = 0; i < w*h; i++) if (id[i] >= 0) hits[id[i]]++;
  }
}
