'use client';

import { useEffect, useState } from 'react';
import { Code, Palette, Zap, Smartphone } from 'lucide-react';
import { Content } from '@/types/content';
import { contentApi, BACKEND_URL } from '@/lib/api';

const defaultServices = [
  {
    icon: <Code className="h-8 w-8" />,
    title: "Web Development",
    description: "Custom web applications built with modern technologies and best practices.",
    imagePath: "/images/landing/service-web-dev.png"
  },
  {
    icon: <Palette className="h-8 w-8" />,
    title: "UI/UX Design",
    description: "Beautiful, user-friendly interfaces that provide exceptional user experiences.",
    imagePath: "/images/landing/service-ui-ux.png"
  },
  {
    icon: <Zap className="h-8 w-8" />,
    title: "Performance Optimization",
    description: "Fast-loading websites optimized for speed and performance across all devices.",
    imagePath: "/images/landing/service-performance.png"
  },
  {
    icon: <Smartphone className="h-8 w-8" />,
    title: "Responsive Design",
    description: "Mobile-first designs that work perfectly on all screen sizes and devices.",
    imagePath: "/images/landing/service-responsive.png"
  }
];

export function ServicesSection() {
  const [servicesContent, setServicesContent] = useState<Content[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchServicesContent = async () => {
      try {
        const content = await contentApi.getBySection('services');
        setServicesContent(content);
      } catch (error) {
        console.error('Failed to fetch services content:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchServicesContent();
  }, []);

  if (loading) {
    return (
      <section id="services" className="section-padding bg-gray-50">
        <div className="max-w-7xl mx-auto container-padding">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-300 rounded w-48 mb-8 mx-auto"></div>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-white p-6 rounded-lg shadow-sm">
                  <div className="h-12 w-12 bg-gray-300 rounded mb-4"></div>
                  <div className="h-6 bg-gray-300 rounded w-3/4 mb-2"></div>
                  <div className="h-4 bg-gray-300 rounded w-full"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const services = servicesContent.length > 0 ? servicesContent : defaultServices.map((service, index) => ({
    ...service,
    id: `default-${index}`,
    slug: `service-${index}`,
    section: 'services',
    order: index,
    published: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));

  return (
    <section id="services" className="section-padding bg-gray-50">
      <div className="max-w-7xl mx-auto container-padding">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-6">
            Our Services
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            We offer comprehensive web development services to help your business succeed online.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
          {services.map((service, index) => (
            <div
              key={service.id || `service-${index}`}
              className="bg-white p-8 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-300 slide-up"
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              <div className="text-primary-600 mb-4 h-16 flex items-center justify-center">
                {'images' in service && service.images && service.images.length > 0 ? (
                  <img
                    src={`${BACKEND_URL}${service.images[0].image.url}`}
                    alt={service.images[0].image.alt || service.title}
                    className="w-16 h-16 object-contain rounded"
                  />
                ) : 'imagePath' in service && service.imagePath ? (
                  <img
                    src={service.imagePath}
                    alt={service.title}
                    className="w-16 h-16 object-contain rounded"
                  />
                ) : 'icon' in service ? (
                  service.icon
                ) : (
                  <Code className="h-8 w-8" />
                )}
              </div>

              <h3 className="text-xl font-bold text-gray-900 mb-3">
                {service.title}
              </h3>

              <p className="text-gray-600 leading-relaxed">
                {'description' in service
                  ? service.description
                  : (service as Content).excerpt || (service as Content).content || 'Professional service description.'
                }
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
