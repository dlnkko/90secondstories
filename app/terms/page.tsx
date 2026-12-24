import type { Metadata } from "next";
import Link from "next/link";
import { EXTRA_PERSON_USD, FILM_USD, INCLUDED_PEOPLE, MAX_PEOPLE, PREVIEW_PEOPLE } from "@/lib/price";
import { ContactEmail, legalLink, LegalPage, Part } from "../legal";

export const metadata: Metadata = { title: "Terms and conditions | 90 Second Stories" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms and conditions" updated="24 December 2026">
      <p className="mt-4 text-lg">These are the rules for using 90 Second Stories and buying a film. By paying for a film, you accept them.</p>

      <Part title="What you get">
        <p>You tell us a story, and we turn it into an animated film of about 90 seconds, with voices and sound. You can add photos or describe the people in it.</p>
        <p>Seeing up to {PREVIEW_PEOPLE} of your characters is free. You only pay if you want the film.</p>
        <p>You must be 18 or older to use the service.</p>
      </Part>

      <Part title="Price and payment">
        <p>A film costs US${FILM_USD}, with up to {INCLUDED_PEOPLE} characters. Each extra character costs US${EXTRA_PERSON_USD}, up to {MAX_PEOPLE} in total. We may email you a lower price for a story you didn&apos;t finish ordering. You see the final price before you pay.</p>
        <p>It is one payment, not a subscription. Whop takes the payment. If your card uses another currency, your bank decides the exchange rate and may charge a fee.</p>
      </Part>

      <Part title="Delivery">
        <p>We start making your film as soon as your payment is confirmed. It is usually ready in under 30 minutes, though it can sometimes take longer. We email you a link to watch and download it, so please check that your email address is right.</p>
        <p>If we can&apos;t make your film, we&apos;ll refund the whole payment.</p>
      </Part>

      <Part id="refunds" title="Refunds">
        <p><strong>If you don&apos;t like your film, we&apos;ll refund the whole payment.</strong> Watch it first, then write to <ContactEmail subject="Refund request" /> with the link to your story page or the email you used to order.</p>
        <p>The refund goes back to the way you paid. Your bank may take a few days to show it.</p>
        <p>This promise is in addition to the rights the law gives you, including any right to cancel an online purchase or to get a refund for something faulty.</p>
      </Part>

      <Part title="Films made with AI">
        <p>AI writes, draws and animates your film from what you tell us. The characters are animated versions of people, not exact copies, and the film may imagine small details you didn&apos;t mention. Please don&apos;t treat it as a record of what happened.</p>
      </Part>

      <Part title="Your story and photos">
        <p>They stay yours. You let us, and the services that work for us, use them only to make and deliver your film, help you and keep the service working. Our <Link href="/privacy" className={legalLink}>privacy page</Link> explains how, and how to have them deleted.</p>
        <p>You confirm that you have permission to use the photos and stories you send. If a photo shows a child, you must be their parent or guardian, or have their permission.</p>
      </Part>

      <Part title="Your film">
        <p>You can keep it, share it and give it to anyone. Anyone who has your share link can watch it. Download a copy to keep, because we can&apos;t promise that the link will work forever.</p>
      </Part>

      <Part title="What you can't send us">
        <ul className="list-disc space-y-2 pl-6">
          <li>Photos or private details of someone who hasn&apos;t agreed to it.</li>
          <li>Anything sexual, and anything that harms or exploits a child.</li>
          <li>Anything made to harass, threaten, deceive or humiliate someone.</li>
          <li>Anything illegal, or that belongs to someone else and you have no right to use.</li>
        </ul>
        <p>We can refuse or remove a story that breaks these rules.</p>
      </Part>

      <Part title="If something goes wrong">
        <p>Write to us first and we&apos;ll try to fix it. Nothing in these terms takes away the rights you have as a consumer where you live, or limits our responsibility where the law doesn&apos;t allow it.</p>
      </Part>

      <Part title="Changes">
        <p>We may update these terms. The ones that apply to your film are the ones on this page on the day you paid.</p>
      </Part>
    </LegalPage>
  );
}
