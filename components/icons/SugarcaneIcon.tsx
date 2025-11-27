import React from 'react';

interface SugarcaneIconProps {
    size?: number;
    className?: string;
}

const SugarcaneIcon: React.FC<SugarcaneIconProps> = ({ size = 24, className = '' }) => {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
        >
            {/* Main stalk */}
            <path d="M12 22V2" />

            {/* Segments/Nodes */}
            <path d="M10 18h4" />
            <path d="M10 14h4" />
            <path d="M10 10h4" />
            <path d="M10 6h4" />

            {/* Leaves */}
            <path d="M12 18c2 0 5-1 6-4" />
            <path d="M12 14c-2 0-5-1-6-4" />
            <path d="M12 10c2 0 5-1 6-4" />
            <path d="M12 6c-2 0-5-1-6-4" />
            <path d="M12 2c2 0 4 1 4 3" />
        </svg>
    );
};

export default SugarcaneIcon;
