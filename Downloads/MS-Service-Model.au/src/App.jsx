import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, Users, Clock, Sparkles } from 'lucide-react';
import ParameterCard from './components/ParameterCard';
import ServiceGrid from './components/ServiceGrid';
import EstimateSidebar from './components/EstimateSidebar';
import { calculatePrice } from './utils/calculatorLogic';

const COMPLEXITY_OPTIONS = [
  { id: 'basic', label: 'Basic', description: 'Standard features' },
  { id: 'standard', label: 'Standard', description: 'Custom workflows' },
  { id: 'premium', label: 'Premium', description: 'Complex logic' },
];

const SIZE_OPTIONS = [
  { id: 'small', label: '1 - 10', description: 'Small Team' },
  { id: 'medium', label: '11 - 100', description: 'Mid Market' },
  { id: 'large', label: '101 - 1000', description: 'Large Corp' },
  { id: 'enterprise', label: '1000+', description: 'Global Scale' },
];

const TIMELINE_OPTIONS = [
  { id: 'rush', label: 'Rush', description: '-50% Time, +100% Cost' },
  { id: 'standard', label: 'Standard', description: 'Optimal Efficiency' },
  { id: 'flexible', label: 'Flexible', description: '+30% Time, -10% Cost' },
];

function App() {
  const [selectedServices, setSelectedServices] = useState([]);
  const [complexity, setComplexity] = useState('standard');
  const [companySize, setCompanySize] = useState('medium');
  const [timeline, setTimeline] = useState('standard');

  const estimate = useMemo(() => {
    return calculatePrice(selectedServices, complexity, companySize, timeline);
  }, [selectedServices, complexity, companySize, timeline]);

  const toggleService = (id, parentId = null) => {
    setSelectedServices(prev => {
      const isSelecting = !prev.includes(id);
      let next = isSelecting ? [...prev, id] : prev.filter(s => s !== id);

      // Auto-select parent if a sub-service is selected
      if (isSelecting && parentId && !next.includes(parentId)) {
        next.push(parentId);
      }

      return next;
    });
  };

  const handleQuoteRequest = () => {
    alert("Quote request sent! Our team will be in touch shortly.");
  };

  return (
    <div className="min-h-screen bg-blitzy-50 text-slate-900 selection:bg-blitzy-accent/10 pb-20">
      <header className="pt-20 pb-12 text-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-4xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-blitzy-200 text-blitzy-accent text-xs font-bold uppercase tracking-widest shadow-sm mb-6">
            <Sparkles className="w-3 h-3" />
            Instant D365 Project Estimator
          </div>
          <h1 className="text-5xl md:text-7xl font-extrabold text-blitzy-navy tracking-tight mb-6">
            Microsoft Dynamics 365 <span className="text-blitzy-accent">Pricing Calculator</span>
          </h1>
          <p className="text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Get an instant, data-driven estimate for your Microsoft Dynamics 365 implementation based on complexity, scale, and timeline factors.
          </p>
        </motion.div>
      </header>

      <main className="max-w-7xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <ParameterCard
              title="Project Parameters"
              icon={Settings}
              options={COMPLEXITY_OPTIONS}
              selected={complexity}
              onSelect={setComplexity}
            />

            <ParameterCard
              title="Company Scale"
              icon={Users}
              options={SIZE_OPTIONS}
              selected={companySize}
              onSelect={setCompanySize}
            />

            <ParameterCard
              title="Timeline Strategy"
              icon={Clock}
              options={TIMELINE_OPTIONS}
              selected={timeline}
              onSelect={setTimeline}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <h2 className="text-2xl font-bold text-blitzy-navy mb-6 px-2 flex items-center gap-3">
              Select Services
              <span className="text-sm font-normal text-slate-500 bg-white border border-blitzy-100 py-1 px-3 rounded-full shadow-sm">
                {selectedServices.length} Selected
              </span>
            </h2>
            <ServiceGrid
              selected={selectedServices}
              onToggle={toggleService}
            />
          </motion.div>
        </div>

        <motion.div
          className="lg:col-span-4 sticky top-8"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
        >
          <EstimateSidebar
            estimate={estimate}
            onSubmit={handleQuoteRequest}
          />
        </motion.div>
      </main>
    </div>
  );
}

export default App;
