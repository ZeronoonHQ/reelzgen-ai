import React from 'react';
import classNames from 'classnames';

const AvatarCard = ({ avatar, selected, onClick }) => {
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
                    src={avatar.image_url}
                    alt={avatar.name || 'AI Avatar'}
                    className="w-full h-full object-cover"
                />
            </div>
            <div className="p-3">
                <h3 className="font-medium text-sm truncate">{avatar.name || 'Unnamed Avatar'}</h3>
            </div>
        </div>
    );
};

export default AvatarCard;