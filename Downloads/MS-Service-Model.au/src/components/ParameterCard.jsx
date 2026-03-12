import React from 'react';
import { motion } from 'framer-motion';

const ParameterCard = ({ title, options, selected, onSelect, icon: Icon }) => {
    return (
        <div className="enterprise-card p-6 mb-6">
            <div className="flex items-center gap-3 mb-4">
                {Icon && <Icon className="w-5 h-5 text-blitzy-accent" />}
                <h3 className="text-lg font-bold text-blitzy-navy uppercase tracking-wider">{title}</h3>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {options.map((option) => (
                    <button
                        key={option.id}
                        onClick={() => onSelect(option.id)}
                        className={`
              p-4 rounded-xl border-2 flex flex-col items-center justify-center text-center gap-1 transition-all duration-200
              ${selected === option.id
                                ? 'border-blitzy-accent bg-blue-50'
                                : 'border-blitzy-100 bg-white hover:border-blitzy-200'}
            `}
                    >
                        <span className={`font-bold ${selected === option.id ? 'text-blitzy-accent' : 'text-slate-700'}`}>
                            {option.label}
                        </span>
                        {option.description && (
                            <span className="text-[10px] uppercase tracking-widest text-slate-500 font-medium">{option.description}</span>
                        )}
                    </button>
                ))}
            </div>
        </div>
    );
};

export default ParameterCard;
