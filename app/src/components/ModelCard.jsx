// src/components/ModelCard.jsx
import React from 'react';
import classNames from 'classnames';

const ModelCard = ({ model, selected, onClick }) => {
    return (
        <div
            className={classNames(
                "border rounded-lg overflow-hidden cursor-pointer transition-all duration-200",
                {
                    "border-primary-500 ring-2 ring-primary-300": selected,
                    "border-gray-200 hover:border-gray-300": !selected
                }
            )}
            onClick={onClick}
        >
            <div className="aspect-square relative">
                <img
                    src={model.image_url}
                    alt={model.name || 'AI Model'}
                    className="w-full h-full object-cover"
                />
            </div>
            <div className="p-3">
                <h3 className="font-medium text-sm truncate">{model.name || 'Unnamed Model'}</h3>
            </div>
        </div>
    );
};

export default ModelCard;