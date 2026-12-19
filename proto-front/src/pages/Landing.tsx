import { Cta } from './landing/Cta'
import { Faq } from './landing/Faq'
import { Footer } from './landing/Footer'
import { Header } from './landing/Header'
import { Hero } from './landing/Hero'
import { HowItWorks } from './landing/HowItWorks'
import { Problem } from './landing/Problem'
import { Proof } from './landing/Proof'

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <Hero />
      <Proof />
      <Problem />
      <HowItWorks />
      <Faq />
      <Cta />
      <Footer />
    </div>
  )
}

