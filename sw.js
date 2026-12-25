// 개인용 앱 설치(PWA)용 서비스 워커: 항상 네트워크를 먼저 보고, 오프라인일 때만 저장해 둔 화면을 보여 줍니다.
const V = "ledger-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;          // 외부 시세·CDN은 건드리지 않음
  if (u.pathname.startsWith("/api/") || u.pathname.indexOf("/api/") >= 0 || u.pathname === "/health" || u.pathname.startsWith("/login") || u.pathname.startsWith("/logout")) return;
  e.respondWith(
    fetch(r).then((res) => {
      if (res.ok && res.type === "basic") { const c = res.clone(); caches.open(V).then((ch) => ch.put(r, c)); }
      return res;
    }).catch(() => caches.match(r).then((m) => m || (r.mode === "navigate" ? caches.match("./") : undefined) || new Response("오프라인입니다. 인터넷에 연결한 뒤 다시 열어 주세요.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } })))
  );
});
