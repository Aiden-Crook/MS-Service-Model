'use client';

import { useEffect, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { Content } from '@/types/content';
import { contentApi, BACKEND_URL } from '@/lib/api';

export function HeroSection() {
  const [heroContent, setHeroContent] = useState<Content | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHeroContent = async () => {
      try {
        const content = await contentApi.getBySection('hero');
        if (content.length > 0) {
          setHeroContent(content[0]);
        }
      } catch (error) {
        console.error('Failed to fetch hero content:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchHeroContent();
  }, []);

  const scrollToAbout = () => {
    const element = document.querySelector('#about');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Default content if no content is loaded
  const defaultTitle = "Welcome to BD-S Forms";
  const defaultSubtitle = "Build powerful, scalable forms with ease.";
  const defaultContent = heroContent?.content || defaultSubtitle;

  if (loading) {
    return (
      <section id="home" className="relative h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100">
        <div className="animate-pulse">
          <div className="h-12 bg-gray-300 rounded w-96 mb-4"></div>
          <div className="h-6 bg-gray-300 rounded w-80"></div>
        </div>
      </section>
    );
  }

  return (
    <section id="home" className="relative h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100 overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 bg-white/10 backdrop-blur-sm"></div>

      {/* Background Image */}
      {heroContent?.images && heroContent.images.length > 0 ? (
        <div className="absolute inset-0">
          <img
            src={`${BACKEND_URL}${heroContent.images[0].image.url}`}
            alt={heroContent.images[0].image.alt || 'Hero background'}
            className="w-full h-full object-cover opacity-20"
          />
        </div>
      ) : (
        <div className="absolute inset-0">
          <img
            src="/images/landing/hero-background.png"
            alt="BD-S Forms background"
            className="w-full h-full object-cover opacity-30"
          />
        </div>
      )}

      <div className="relative z-10 text-center px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-gray-900 mb-6 fade-in">
          {heroContent?.title || defaultTitle}
        </h1>

        <p className="text-lg sm:text-xl md:text-2xl text-gray-700 mb-8 max-w-2xl mx-auto slide-up">
          {defaultContent}
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12">
          <button
            onClick={() => document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' })}
            className="btn-primary text-lg px-8 py-4 scale-in"
          >
            Get Started
          </button>
          <button
            onClick={scrollToAbout}
            className="btn-secondary text-lg px-8 py-4"
          >
            Learn More
          </button>
        </div>
      </div>

      {/* Scroll Indicator */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 animate-bounce">
        <button
          onClick={scrollToAbout}
          className="p-2 rounded-full bg-white/20 backdrop-blur-sm hover:bg-white/30 transition-colors"
          aria-label="Scroll to about section"
        >
          <ArrowDown className="h-6 w-6 text-gray-700" />
        </button>
      </div>
    </section>
  );
}
