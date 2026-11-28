import React from 'react';
import { Link } from 'react-router-dom';
import { FileVideo } from 'lucide-react';
import Button from './Button';

const EmptyState = ({
                        title,
                        description,
                        icon: Icon = FileVideo,
                        actionText,
                        actionLink
                    }) => {
    return (
        <div className="text-center py-16 px-4 max-w-md mx-auto">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-6">
                <Icon className="w-8 h-8 text-gray-500" />
            </div>

            <h3 className="text-lg font-medium mb-2">{title}</h3>
            <p className="text-gray-500 mb-6">{description}</p>

            {actionText && actionLink && (
                <Link to={actionLink}>
                    <Button>{actionText}</Button>
                </Link>
            )}
        </div>
    );
};

export default EmptyState;