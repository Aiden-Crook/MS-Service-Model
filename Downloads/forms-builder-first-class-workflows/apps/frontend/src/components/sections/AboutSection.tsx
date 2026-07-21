'use client';

import { useEffect, useState } from 'react';
import { Content } from '@/types/content';
import { contentApi, BACKEND_URL } from '@/lib/api';

export function AboutSection() {
  const [aboutContent, setAboutContent] = useState<Content[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAboutContent = async () => {
      try {
        const content = await contentApi.getBySection('about');
        setAboutContent(content);
      } catch (error) {
        console.error('Failed to fetch about content:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAboutContent();
  }, []);

  if (loading) {
    return (
      <section id="about" className="section-padding bg-white">
        <div className="max-w-7xl mx-auto container-padding">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-300 rounded w-48 mb-8 mx-auto"></div>
            <div className="grid md:grid-cols-2 gap-12">
              <div className="space-y-4">
                <div className="h-6 bg-gray-300 rounded w-full"></div>
                <div className="h-6 bg-gray-300 rounded w-3/4"></div>
                <div className="h-6 bg-gray-300 rounded w-5/6"></div>
              </div>
              <div className="h-64 bg-gray-300 rounded"></div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const mainContent = aboutContent.find(item => item.order === 0) || aboutContent[0];
  const hasImage = mainContent?.images && mainContent.images.length > 0;

  return (
    <section id="about" className="section-padding bg-white">
      <div className="max-w-7xl mx-auto container-padding">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-6">
            About Us
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Learn more about our mission, values, and the professional services we offer.
          </p>
        </div>

        {aboutContent.length > 0 ? (
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              {aboutContent.map((item, index) => (
                <div key={item.id} className="slide-up" style={{ animationDelay: `${index * 0.1}s` }}>
                  <h3 className="text-2xl font-bold text-gray-900 mb-4">
                    {item.title}
                  </h3>
                  {item.excerpt && (
                    <p className="text-gray-600 mb-4 font-medium">
                      {item.excerpt}
                    </p>
                  )}
                  {item.content && (
                    <div
                      className="text-gray-700 leading-relaxed prose prose-lg max-w-none"
                      dangerouslySetInnerHTML={{ __html: item.content }}
                    />
                  )}
                </div>
              ))}
            </div>

            {hasImage && mainContent.images && mainContent.images.length > 0 && (
              <div className="scale-in">
                <div className="relative">
                  <img
                    src={`${BACKEND_URL}${mainContent.images[0].image.url}`}
                    alt={mainContent.images[0].image.alt || mainContent.title}
                    className="w-full h-96 object-cover rounded-lg shadow-xl"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent rounded-lg"></div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div className="space-y-6 slide-up">
                <h3 className="text-2xl font-bold text-gray-900">
                  Our Story
                </h3>
                <p className="text-gray-700 leading-relaxed">
                  We are a professional web development company dedicated to creating beautiful,
                  functional websites that help businesses succeed online. With years of experience
                  in web development, design, and digital marketing, we bring your vision to life.
                </p>
                <p className="text-gray-700 leading-relaxed">
                  Our team combines technical expertise with creative vision to deliver websites
                  that not only look great but also perform exceptionally well. We believe in
                  building long-term relationships with our clients and providing ongoing support
                  to ensure your online presence continues to thrive.
                </p>
              </div>

              <div className="scale-in">
                <div className="bg-gradient-to-br from-primary-100 to-primary-200 h-96 rounded-lg flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-24 h-24 bg-primary-600 rounded-full mx-auto mb-4 flex items-center justify-center">
                      <span className="text-white text-2xl font-bold">P</span>
                    </div>
                    <p className="text-primary-700 font-medium">Professional Team</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
