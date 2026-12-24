import type { Metadata } from "next";
import { ContactEmail, legalLink as link, LegalPage, Part } from "../legal";
import { OWNER_NAME } from "@/lib/site";
import { CookieSettings, Pixel } from "../pixel";

export const metadata: Metadata = { title: "Privacy and cookies | 90 Second Stories" };

const email = <ContactEmail subject="Privacy request" />;

// Every service that receives customer data. Add a new one here before using it.
const SERVICES = [
  { name: "Anthropic and Google (Gemini)", does: "Read your story, write the script and check the pictures and scenes." },
  { name: "fal, which runs an OpenAI image model", does: "Draws your characters from your photos or descriptions." },
  { name: "Revana or Kie.ai", does: "Makes the video, and sometimes draws the characters, using the AI models it offers." },
  { name: "Vercel, Supabase and Cloudflare", does: "Run the website and store your story, photos and film." },
  { name: "Whop", does: "Takes your payment. We never see your card number." },
  { name: "Resend", does: "Sends our emails to you." },
  { name: "DataFast", does: "Counts visits to our home page and form, without cookies. It never gets your story, photos, email or the link to your story." },
  { name: "Meta", does: "Measures our ads, only if you say yes to cookies. It never gets your story, photos or email from us." },
];

const COOKIES = [
  { name: "_fbp and _fbc", does: "Meta cookies that connect a visit to the ad it came from. Set only if you say yes.", lasts: "Up to 90 days" },
  { name: "ad-cookies", does: "Remembers your answer about cookies. Stays in your browser.", lasts: "Until you clear it" },
  { name: "datafast_…", does: "Counts your visit once while this tab is open. Not a cookie, and not used for ads.", lasts: "Until you close the tab" },
  { name: "purchase-…", does: "Stops one purchase being counted twice. Saved only if you say yes.", lasts: "Until you clear it" },
];

function Rows({ items }: { items: { name: string; does: string; lasts?: string }[] }) {
  return (
    <dl className="divide-y divide-paper rounded-xl bg-white px-5">
      {items.map((item) => (
        <div key={item.name} className="py-4">
          <dt className="font-bold">{item.name}</dt>
          <dd>{item.does}</dd>
          {item.lasts && <dd className="text-muted">{item.lasts}</dd>}
        </div>
      ))}
    </dl>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <LegalPage title="Privacy and cookies" updated="24 December 2026">
        <p className="mt-4 text-lg">You trust us with family stories and photos. This page says what we collect, who receives it, and how to have it deleted. {OWNER_NAME} is responsible for this information.</p>

        <Part title="What we collect">
          <ul className="list-disc space-y-2 pl-6">
            <li><strong>Your story:</strong> what you write, and the names, descriptions, ages, places and dates you add.</li>
            <li><strong>Your photos:</strong> the ones you choose to upload, and the date you confirmed you can use them.</li>
            <li><strong>What we make:</strong> the characters, the script and the film.</li>
            <li><strong>Your email and order:</strong> where to send the film, and the payment reference from Whop.</li>
            <li><strong>Technical data:</strong> your IP address and browser details, which our hosting services receive when you open the site.</li>
            <li><strong>Visit data:</strong> which page or ad link you opened, the site you came from, your browser, language, screen size and approximate location, and whether you answered the first question and saw your characters. DataFast works this out using your IP address, without cookies.</li>
            <li><strong>Ad data:</strong> only if you say yes to cookies. See the cookies section below.</li>
          </ul>
          <p>Your answers stay in your browser until you press &ldquo;Show me my characters&rdquo;. Then they are sent to us.</p>
        </Part>

        <Part title="Why we use it">
          <ul className="list-disc space-y-2 pl-6">
            <li><strong>To make and deliver your film</strong>, including the free characters. We need this to do what you asked for (contract).</li>
            <li><strong>To send you one offer</strong> if you leave your email and don&apos;t finish paying. This is our legitimate interest in selling our films. You can say no when you give your email, or with the link in that email.</li>
            <li><strong>To help you, fix problems and prevent misuse.</strong> This is our legitimate interest in running the service. It is also why we use details about the other people in your story.</li>
            <li><strong>To keep records of payments</strong> where the law requires it (legal obligation).</li>
            <li><strong>To see how many people visit and where they stop.</strong> This is our legitimate interest in improving the site.</li>
            <li><strong>To measure our ads.</strong> Only with your consent.</li>
          </ul>
          <p>We don&apos;t sell your information, and we don&apos;t post your story, photos or film.</p>
        </Part>

        <Part title="Photos of other people and children">
          <p>Only upload photos you have permission to use. For a child, you must be their parent or guardian, or have their permission. The service is for adults, so please don&apos;t use it if you are under 18.</p>
          <p>If you are in a photo or story and didn&apos;t agree to it, write to us and we&apos;ll remove it.</p>
        </Part>

        <Part title="Who receives it">
          <p>We use AI and other services to make your film. Each one gets what it needs for its part.</p>
          <Rows items={SERVICES} />
          <p>Some of these services work outside the UK, including in the United States, so your information may be processed there. Write to us if you want to know more about how it is protected.</p>
        </Part>

        <Part title="Who can see your film">
          <p>Your story page has a private link that is hard to guess, but anyone who has it can open it. The share link lets anyone who receives it watch the film. Send them only to people you trust.</p>
        </Part>

        <Part title="How long we keep it, and how to delete it">
          <p>We keep your story, photos and film so you can come back to them, until you ask us to delete them. This also applies if you only saw the free characters.</p>
          <p>To delete everything, write to {email} with the link to your story page. We&apos;ll do it within one month. We may need to keep a basic record of your payment for as long as tax law requires.</p>
        </Part>

        <Part title="Your rights">
          <p>You can ask us for a copy of your information, or ask us to correct it, delete it, move it, or stop or limit how we use it. You can take back your consent at any time. It&apos;s free, and we&apos;ll answer within one month.</p>
          <p>If you are in the UK and unhappy with how we handled it, you can complain to the <a href="https://ico.org.uk/make-a-complaint/" className={link}>Information Commissioner&apos;s Office</a>.</p>
        </Part>

        <Part id="cookies" title="Cookies">
          <p>If you say yes, we use the Meta pixel to see which ads work. It tells Meta that you visited, which ad link you used, and whether you answered the first question, saw your characters, started a payment or bought a film, and its price. Meta also receives your IP address and browser details, and may use this to choose the ads you see. Read <a href="https://www.facebook.com/privacy/policy/" className={link}>Meta&apos;s privacy policy</a>.</p>
          <p>If you say no, the pixel doesn&apos;t load and everything else works the same. We still count visits with DataFast, which doesn&apos;t use cookies.</p>
          <Rows items={COOKIES} />
          <p>Whop uses its own cookies on its payment page.</p>
          <CookieSettings />
        </Part>

        <Part title="Changes">
          <p>If we change how we use your information, we&apos;ll update this page and its date.</p>
        </Part>
      </LegalPage>
      <Pixel measure={false} />
    </>
  );
}
