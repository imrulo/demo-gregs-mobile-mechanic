import { ChatLauncher } from "@/components/chat-launcher";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { HowItWorks } from "@/components/how-it-works";
import { Quote } from "@/components/quote";
import { Reviews } from "@/components/reviews";
import { Services } from "@/components/services";

export default function Home() {
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <Header />
      <main id="content">
        <Hero />
        <Reviews />
        <Services />
        <HowItWorks />
        <Quote />
      </main>
      <Footer />
      <ChatLauncher />
    </>
  );
}
