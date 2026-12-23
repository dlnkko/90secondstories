// The one Meta pixel, for every ad link. app/pixel.tsx loads it on the funnel and pixel.html on the pages after it, only with consent.
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];
// On this computer the events wait in fbq.queue, so tests never reach Meta.
if(/^(localhost|127\.0\.0\.1)$/.test(f.location.hostname))return;
t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
// Each question changes the browser history. Without this, every question would count as a visit.
fbq.disablePushState = true;
// Only the events we name are sent, not the text of the buttons or the page.
fbq('set', 'autoConfig', false, '1901394861286313');
fbq('init', '1901394861286313');
