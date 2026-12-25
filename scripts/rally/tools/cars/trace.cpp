// Light of a car model for the game: ray tracing on the processor. g++ -O3 -march=native -ffast-math -shared -fPIC -pthread trace.cpp -o trace.so
#include <vector>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <thread>
#include <atomic>
struct V3 { float x, y, z; }; static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; } static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; } static inline V3 operator*(V3 a, float k) { return {a.x * k, a.y * k, a.z * k}; }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; } static inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; } static inline V3 norm(V3 a) { return a * (1 / std::sqrt(dot(a, a) + 1e-30f)); }
struct Node { float lo[3], hi[3]; int32_t a, n; };                         // n > 0: leaf with n triangles from a on; else children a, a + 1
struct Tri { V3 p, e1, e2; int32_t id; };
struct Hit { float t; int32_t id; float u, v; };
struct Bvh {
  std::vector<Node> N; std::vector<Tri> T;
  void make(const float* V, const int32_t* I, int n) {
    T.resize(n); std::vector<V3> c(n); for (int i = 0; i < n; i++) { V3 q[3]; for (int k = 0; k < 3; k++) std::memcpy(&q[k], V + 3 * I[i * 3 + k], 12); T[i] = {q[0], q[1] - q[0], q[2] - q[0], i}; }
    N.clear(); N.reserve(n * 2 + 2); N.push_back({}); if (n) build(0, 0, n); else { N[0].n = 0; N[0].a = -1; }
  }
  void box(Tri& t, float* lo, float* hi) { V3 q[3] = {t.p, t.p + t.e1, t.p + t.e2}; for (auto& p : q) { float f[3] = {p.x, p.y, p.z}; for (int k = 0; k < 3; k++) { lo[k] = std::min(lo[k], f[k]); hi[k] = std::max(hi[k], f[k]); } } }
  static float area(const float* lo, const float* hi) { float a = hi[0] - lo[0], b = hi[1] - lo[1], c = hi[2] - lo[2]; return a < 0 ? 0 : a * b + b * c + c * a; }
  static float mid(const Tri& t, int k) { V3 m = t.p + (t.e1 + t.e2) * (1 / 3.f); return k == 0 ? m.x : k == 1 ? m.y : m.z; }
  void build(int me, int a, int b) {
    float lo[3] = {1e9, 1e9, 1e9}, hi[3] = {-1e9, -1e9, -1e9}, cl[3] = {1e9, 1e9, 1e9}, ch[3] = {-1e9, -1e9, -1e9}; for (int i = a; i < b; i++) { box(T[i], lo, hi); for (int k = 0; k < 3; k++) { float m = mid(T[i], k); cl[k] = std::min(cl[k], m); ch[k] = std::max(ch[k], m); } }
    std::memcpy(N[me].lo, lo, 12); std::memcpy(N[me].hi, hi, 12); int n = b - a; if (n <= 3) { N[me].a = a; N[me].n = n; return; }
    float best = 1e30; int axis = -1, cut = 0; const int B = 16; for (int k = 0; k < 3; k++) { float w = ch[k] - cl[k]; if (w < 1e-7f) continue; float bl[B][3], bh[B][3]; int c[B] = {}; for (int q = 0; q < B; q++) for (int j = 0; j < 3; j++) { bl[q][j] = 1e9; bh[q][j] = -1e9; }
      for (int i = a; i < b; i++) { int q = std::min(B - 1, int((mid(T[i], k) - cl[k]) / w * B)); c[q]++; box(T[i], bl[q], bh[q]); }
      float ra[B]; int rc[B]; float l[3] = {1e9, 1e9, 1e9}, h[3] = {-1e9, -1e9, -1e9}; int s = 0; for (int q = B - 1; q > 0; q--) { for (int j = 0; j < 3; j++) { l[j] = std::min(l[j], bl[q][j]); h[j] = std::max(h[j], bh[q][j]); } s += c[q]; ra[q] = area(l, h); rc[q] = s; }
      for (int j = 0; j < 3; j++) { l[j] = 1e9; h[j] = -1e9; } s = 0; for (int q = 0; q < B - 1; q++) { for (int j = 0; j < 3; j++) { l[j] = std::min(l[j], bl[q][j]); h[j] = std::max(h[j], bh[q][j]); } s += c[q]; if (!s || !rc[q + 1]) continue; float e = s * area(l, h) + rc[q + 1] * ra[q + 1]; if (e < best) { best = e; axis = k; cut = q; } } }
    int m; if (axis < 0) m = (a + b) / 2; else { float w = ch[axis] - cl[axis], c0 = cl[axis]; m = std::partition(T.begin() + a, T.begin() + b, [&](const Tri& t) { return std::min(B - 1, int((mid(t, axis) - c0) / w * B)) <= cut; }) - T.begin(); if (m == a || m == b) m = (a + b) / 2; }
    int c = N.size(); N.push_back({}); N.push_back({}); N[me].a = c; N[me].n = 0; build(c, a, m); build(c + 1, m, b);
  }
  bool cast(V3 o, V3 d, Hit& h, bool any = false) const {
    if (T.empty()) return false; float id[3] = {1 / d.x, 1 / d.y, 1 / d.z}, oo[3] = {o.x, o.y, o.z}; int st[96], sp = 0; st[sp++] = 0; bool got = false;
    auto slab = [&](const Node& n) { float t0 = 0, t1 = h.t; for (int k = 0; k < 3; k++) { float a = (n.lo[k] - oo[k]) * id[k], b = (n.hi[k] - oo[k]) * id[k]; t0 = std::max(t0, std::min(a, b)); t1 = std::min(t1, std::max(a, b)); } return t0 <= t1 ? t0 : 1e30f; };
    if (slab(N[0]) > 1e29f) return false;
    while (sp) { const Node& n = N[st[--sp]]; if (n.n) { for (int i = n.a; i < n.a + n.n; i++) { const Tri& t = T[i]; V3 p = cross(d, t.e2); float det = dot(t.e1, p); if (std::fabs(det) < 1e-14f) continue; float q = 1 / det; V3 s = o - t.p; float u = dot(s, p) * q; if (u < 0 || u > 1) continue; V3 r = cross(s, t.e1); float v = dot(d, r) * q; if (v < 0 || u + v > 1) continue; float k = dot(t.e2, r) * q; if (k > 1e-5f && k < h.t) { h = {k, t.id, u, v}; got = true; if (any) return true; } } continue; }
      float a = slab(N[n.a]), b = slab(N[n.a + 1]); if (a < b) { if (b < 1e29f) st[sp++] = n.a + 1; st[sp++] = n.a; } else { if (a < 1e29f) st[sp++] = n.a; if (b < 1e29f) st[sp++] = n.a + 1; } }
    return got;
  }
};
struct Rng { uint64_t s; uint32_t next() { s = s * 6364136223846793005ULL + 1442695040888963407ULL; uint32_t x = ((s >> 18u) ^ s) >> 27u, r = s >> 59u; return (x >> r) | (x << ((-r) & 31)); } float f() { return next() * 2.3283064e-10f; } };
static Bvh B[2];
static inline void frame(V3 n, V3& a, V3& b) { a = norm(std::fabs(n.z) < .9f ? cross({0, 0, 1}, n) : cross({1, 0, 0}, n)); b = cross(n, a); }
static inline V3 around(V3 n, float u, float v) { V3 a, b; frame(n, a, b); float r = std::sqrt(u), p = 6.2831853f * v; return norm(a * (r * std::cos(p)) + b * (r * std::sin(p)) + n * std::sqrt(std::max(0.f, 1 - u))); }
template <class F> static void all(int64_t n, F f) { std::atomic<int64_t> at(0); std::vector<std::thread> w; for (unsigned k = 0; k < std::max(1u, std::thread::hardware_concurrency()); k++) w.emplace_back([&] { for (;;) { int64_t a = at.fetch_add(512); if (a >= n) return; for (int64_t i = a; i < std::min(n, a + 512); i++) f(i); } }); for (auto& t : w) t.join(); }
/** the 24 lobes of docs/ARCHITECTURE.md: adds w times their values in the direction d */
static inline void lobes(V3 d, float w, float* o) {
  float az = std::atan2(d.x, d.y) * 57.29578f, el = std::asin(std::max(-1.f, std::min(1.f, d.z))) * 57.29578f; if (az < 0) az += 360; float q = az / 45; int j = int(q); float f = q - j; j &= 7; float a = std::cos(1.5707963f * f); a *= a; float b0, b1, b2;
  if (el < 8) { float t = std::min(1.f, std::max(0.f, (el + 25) / 33)); b0 = std::cos(1.5707963f * t); b0 *= b0; b1 = 1 - b0; b2 = 0; } else { float t = std::min(1.f, (el - 8) / 37); b1 = std::cos(1.5707963f * t); b1 *= b1; b2 = 1 - b1; b0 = 0; }
  int k = (j + 1) & 7; o[j] += w * a * b0; o[k] += w * (1 - a) * b0; o[8 + j] += w * a * b1; o[8 + k] += w * (1 - a) * b1; o[16 + j] += w * a * b2; o[16 + k] += w * (1 - a) * b2;
}
extern "C" {
void build(int k, const float* V, const int32_t* I, int n) { B[k].make(V, I, n); }
/** share of the rays of the half sphere that leave the car without touching it (not into the ground: weight .5) */
void exposure(int n, const float* P, const float* N, int spp, float* out) { all(n, [&](int64_t i) { Rng r{uint64_t(i) * 7919 + 1}; V3 p{P[i * 3], P[i * 3 + 1], P[i * 3 + 2]}, m{N[i * 3], N[i * 3 + 1], N[i * 3 + 2]}; float s = 0; for (int k = 0; k < spp; k++) { V3 d = around(m, r.f(), r.f()); Hit h{1e9, -1, 0, 0}; if (!B[0].cast(p + m * 2e-4f, d, h, true)) s += d.z < 0 ? .5f : 1; } out[i] = s / spp; }); }
/** Ground: grid GX x GY x 24 over [-5, 5] x [-6, 6], light per lobe. */
const int GX = 100, GY = 120;
static inline const float* ground_at(const float* G, V3 p) { int x = int((p.x + 5) * 10), y = int((p.y + 6) * 10); x = std::max(0, std::min(GX - 1, x)); y = std::max(0, std::min(GY - 1, y)); return G + (y * GX + x) * 24; }
void ground(int spp, float* G) { all(GX * GY, [&](int64_t i) { Rng r{uint64_t(i) * 104729 + 5}; float* o = G + i * 24; std::memset(o, 0, 96); V3 p{(i % GX + .5f) / 10 - 5, (i / GX + .5f) / 10 - 6, 0}; for (int k = 0; k < spp; k++) { V3 d = around({0, 0, 1}, (k + r.f()) / spp, r.f()); Hit h{1e9, -1, 0, 0}; if (!B[0].cast(p + V3{0, 0, 1e-3f}, d, h, true)) lobes(d, 1.f / spp, o); } }); }
/**
 * Irradiance / pi of n places for each lobe. uv: 6 per triangle of set 0, grey: brightness of each triangle, L: S x S x 24 light of the last round (or null), G: the ground.
 * hub != null: the places belong to a wheel around (0, 0, 0): every ray at another angle of the wheel, at the front or the rear axle (hub: 2 x 3); set 1 = that wheel, set 2 is not needed: B[0] must then be the car without wheels.
 */
void light(int64_t n, const float* P, const float* N, int spp, const float* uv, const float* grey, int S, const float* L, const float* G, const float* hub, float* out, uint64_t seed) {
  all(n, [&](int64_t i) { Rng r{(uint64_t(i) + seed * 7777777) * 2654435761ULL + 11}; float* o = out + i * 24; float acc[24] = {}; V3 p{P[i * 3], P[i * 3 + 1], P[i * 3 + 2]}, m{N[i * 3], N[i * 3 + 1], N[i * 3 + 2]}; float sh = r.f();
    for (int k = 0; k < spp; k++) { float g = k * .6180339887f + sh; V3 d = around(m, (k + r.f()) / spp, g - std::floor(g)), q = p + m * 3e-4f; Hit h{1e9, -1, 0, 0};
      if (hub) { if (B[1].cast(q, d, h, true)) { for (int c = 0; c < 24; c++) acc[c] += .004f / 24; continue; } float a = 6.2831853f * r.f(), c = std::cos(a), s = std::sin(a); auto turn = [&](V3 v) { return V3{v.x, v.y * c - v.z * s, v.y * s + v.z * c}; }; const float* b = hub + 3 * (k & 1); q = turn(q) + V3{b[0], b[1], b[2]}; d = turn(d); }
      float tg = d.z < -1e-5f ? -q.z / d.z : 1e9f; h.t = tg > 0 ? tg : 1e-3f; bool car = B[0].cast(q, d, h);
      if (car) { if (!L) continue; const float* t = uv + h.id * 6; float w = 1 - h.u - h.v, x = t[0] * w + t[2] * h.u + t[4] * h.v, y = t[1] * w + t[3] * h.u + t[5] * h.v; if (x < 0) { continue; } int X = std::min(S - 1, std::max(0, int(x * S))), Y = std::min(S - 1, std::max(0, int(y * S))); const float* l = L + (int64_t(Y) * S + X) * 24; float e = grey[h.id]; for (int c = 0; c < 24; c++) acc[c] += e * l[c]; }
      else if (tg < 1e8f) { const float* l = ground_at(G, q + d * tg); for (int c = 0; c < 24; c++) acc[c] += .12f * l[c]; }
      else lobes(d, 1, acc); }
    for (int c = 0; c < 24; c++) o[c] = acc[c] / spp; });
}
static float hash(int x, int y, int z) { uint32_t h = uint32_t(x) * 73856093u ^ uint32_t(y) * 19349663u ^ uint32_t(z) * 83492791u; h = (h ^ (h >> 13)) * 1274126177u; return (h ^ (h >> 16)) * 2.3283064e-10f; }
static float noise(V3 p) { int x = std::floor(p.x), y = std::floor(p.y), z = std::floor(p.z); float u = p.x - x, v = p.y - y, w = p.z - z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); float s = 0; for (int k = 0; k < 8; k++) s += hash(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2)) * ((k & 1) ? u : 1 - u) * ((k >> 1 & 1) ? v : 1 - v) * ((k >> 2) ? w : 1 - w); return s; }
/** fractal noise of n places: 3 values each: coarse, fine, specks */
void noises(int64_t n, const float* P, float* out) { all(n, [&](int64_t i) { V3 p{P[i * 3], P[i * 3 + 1], P[i * 3 + 2]}; float a = 0, k = .5f, f = 2.2f; for (int o = 0; o < 4; o++) { a += k * noise(p * f); k *= .5f; f *= 2.1f; } float b = 0; k = .5f; f = 26; for (int o = 0; o < 4; o++) { b += k * noise(p * f + V3{7, 3, 1}); k *= .5f; f *= 2.1f; } out[i * 3] = a / .9375f; out[i * 3 + 1] = b / .9375f; out[i * 3 + 2] = noise(p * 210) * .6f + noise(p * 95) * .4f; }); }
/** which triangle covers each texel (-1: none) and its u, v; edges grow by g texels */
void cover(int n, const float* uv, int S, float g, int32_t* id, float* bar) {
  for (int pass = 0; pass < 2; pass++) { float e = pass ? 0 : g; for (int i = 0; i < n; i++) { const float* t = uv + i * 6; float ax = t[0] * S, ay = t[1] * S, bx = t[2] * S, by = t[3] * S, cx = t[4] * S, cy = t[5] * S, det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (std::fabs(det) < 1e-9f) continue;
    float l0 = std::hypot(cx - bx, cy - by), l1 = std::hypot(cx - ax, cy - ay), l2 = std::hypot(bx - ax, by - ay), A = std::fabs(det), e0 = e * l0 / A, e1 = e * l1 / A, e2 = e * l2 / A; int x0 = std::max(0, int(std::min({ax, bx, cx}) - e - 1)), x1 = std::min(S - 1, int(std::max({ax, bx, cx}) + e + 1)), y0 = std::max(0, int(std::min({ay, by, cy}) - e - 1)), y1 = std::min(S - 1, int(std::max({ay, by, cy}) + e + 1));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float px = x + .5f - ax, py = y + .5f - ay, u = (px * (cy - ay) - (cx - ax) * py) / det, v = ((bx - ax) * py - px * (by - ay)) / det, w = 1 - u - v; if (w < -e0 || u < -e1 || v < -e2) continue; int64_t k = int64_t(y) * S + x; if (!pass && id[k] >= 0) continue; if (!pass) { u = std::max(0.f, std::min(1.f, u)); v = std::max(0.f, std::min(1 - u, v)); } id[k] = i; bar[k * 2] = u; bar[k * 2 + 1] = v; } } }
}
}
