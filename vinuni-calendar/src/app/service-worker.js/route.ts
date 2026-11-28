import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_SENDER_ID ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  };
  const hasFcm = Object.values(config).every(Boolean);
  const source = `${hasFcm ? `importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js");importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js");firebase.initializeApp(${JSON.stringify(config)});const messaging=firebase.messaging();messaging.onBackgroundMessage((payload)=>{const title=payload.notification?.title||"VinUni Campus";self.registration.showNotification(title,{body:payload.notification?.body||"Bạn có hoạt động sắp tới.",data:{url:payload.fcmOptions?.link||"/dashboard"}})});` : ""}
const CACHE="vinuni-campus-shell-v1";const OFFLINE="/offline.html";
self.addEventListener("install",(event)=>{event.waitUntil(caches.open(CACHE).then((cache)=>cache.addAll([OFFLINE])));self.skipWaiting()});
self.addEventListener("activate",(event)=>{event.waitUntil(caches.keys().then((keys)=>Promise.all(keys.filter((key)=>key!==CACHE).map((key)=>caches.delete(key)))));self.clients.claim()});
self.addEventListener("fetch",(event)=>{const request=event.request;const url=new URL(request.url);if(request.method!=="GET"||url.origin!==self.location.origin||url.pathname.startsWith("/api/")||url.pathname.startsWith("/_next/data/"))return;if(request.mode==="navigate"){event.respondWith(fetch(request).catch(async()=>await caches.match(OFFLINE)))}if(["script","style","font","image"].includes(request.destination)){event.respondWith(caches.match(request).then((cached)=>cached||fetch(request).then((response)=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then((cache)=>cache.put(request,copy))}return response})))}});
self.addEventListener("notificationclick",(event)=>{event.notification.close();const url=event.notification.data?.url||"/dashboard";event.waitUntil(clients.openWindow(url))});`;
  return new NextResponse(source, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store", "Service-Worker-Allowed": "/" } });
}
