import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Info } from 'lucide-react';
import { SERVICES } from '../utils/calculatorLogic';

const ServiceGrid = ({ selected, onToggle }) => {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {SERVICES.map((service) => {
                const isMainSelected = selected.includes(service.id);

                return (
                    <motion.div
                        key={service.id}
                        layout
                        className={`
              relative enterprise-card p-6 transition-all duration-300 border-2
              ${isMainSelected ? 'border-blitzy-accent ring-1 ring-blitzy-accent/20 bg-blue-50/30' : 'border-blitzy-100'}
            `}
                    >
                        <div
                            className="flex justify-between items-start mb-4 cursor-pointer"
                            onClick={() => onToggle(service.id)}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`
                  w-10 h-10 rounded-lg flex items-center justify-center transition-colors
                  ${isMainSelected ? 'bg-blitzy-accent text-white' : 'bg-blitzy-100 text-slate-400'}
                `}>
                                    <Check className={`w-6 h-6 transform transition-transform duration-300 ${isMainSelected ? 'scale-100' : 'scale-0'}`} />
                                </div>
                                <h4 className="text-lg font-bold text-blitzy-navy">{service.name}</h4>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 mb-4 pl-12">
                            {service.subServices.map((sub) => {
                                const isSubSelected = selected.includes(sub.id);
                                return (
                                    <div
                                        key={sub.id}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onToggle(sub.id, service.id);
                                        }}
                                        className={`
                        flex items-center gap-2 text-sm cursor-pointer p-1.5 rounded-lg transition-colors group
                        ${isSubSelected ? 'text-blitzy-accent font-bold' : 'text-slate-600 hover:bg-blitzy-50'}
                    `}
                                    >
                                        <div className={`
                      w-4 h-4 rounded border flex items-center justify-center transition-colors
                      ${isSubSelected ? 'bg-blitzy-accent border-blitzy-accent' : 'border-blitzy-200 group-hover:border-blitzy-accent/50'}
                    `}>
                                            {isSubSelected && <Check className="w-3 h-3 text-white" />}
                                        </div>
                                        {sub.name}
                                    </div>
                                );
                            })}
                        </div>

                        <div className="pt-4 border-t border-blitzy-100 flex items-center gap-2 text-[10px] text-slate-400 uppercase tracking-widest font-bold">
                            <Info className="w-3 h-3" />
                            Resource Weight: {service.baseUnits} units
                        </div>
                    </motion.div>
                );
            })}
        </div>
    );
};

export default ServiceGrid;
