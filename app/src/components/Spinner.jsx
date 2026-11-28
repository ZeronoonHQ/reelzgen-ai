// src/components/Spinner.jsx
import React from 'react';

const Spinner = ({ size = 'md', className = '' }) => {
    // Size variants
    const sizeClasses = {
        sm: 'w-4 h-4 border-2',
        md: 'w-8 h-8 border-3',
        lg: 'w-12 h-12 border-4',
        xl: 'w-16 h-16 border-4'
    };

    const spinnerClasses = `
    inline-block rounded-full
    border-transparent border-t-primary-600
    animate-spin
    ${sizeClasses[size] || sizeClasses.md}
    ${className}
  `;

    return <div className={spinnerClasses} role="status" aria-label="Loading"></div>;
};

export default Spinner;