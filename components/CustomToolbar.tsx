import React from 'react';
import { ToolbarProps } from 'react-big-calendar';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';

const CustomToolbar: React.FC<ToolbarProps> = (props) => {
    const { date, onNavigate, view, onView } = props;

    const goToBack = () => {
        onNavigate('PREV');
    };

    const goToNext = () => {
        onNavigate('NEXT');
    };

    const goToCurrent = () => {
        onNavigate('TODAY');
    };

    const label = () => {
        return (
            <span className="text-xl font-bold text-gray-800 capitalize tracking-tight font-sans">
                {format(date, 'MMMM yyyy')}
            </span>
        );
    };

    return (
        <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
            <div className="flex items-center gap-2">
                {/* Icon & Label */}
                <div className="p-2 bg-sage-100 text-sage-600 rounded-lg">
                    <CalendarIcon size={20} />
                </div>
                {label()}
            </div>

            <div className="flex items-center gap-3 bg-gray-50 p-1 rounded-xl border border-gray-100">

                <button
                    onClick={goToBack}
                    className="p-2 hover:bg-white hover:shadow-sm rounded-lg text-gray-500 hover:text-sage-600 transition-all border border-transparent hover:border-gray-100"
                    title="Previous Month"
                >
                    <ChevronLeft size={18} />
                </button>

                <button
                    onClick={goToCurrent}
                    className="px-4 py-1.5 bg-white shadow-sm border border-gray-100 rounded-lg text-sm font-bold text-sage-700 hover:text-sage-800 transition-colors"
                >
                    Today
                </button>

                <button
                    onClick={goToNext}
                    className="p-2 hover:bg-white hover:shadow-sm rounded-lg text-gray-500 hover:text-sage-600 transition-all border border-transparent hover:border-gray-100"
                    title="Next Month"
                >
                    <ChevronRight size={18} />
                </button>

            </div>

            {/* View Switcher (Optional, if we enable Week/Day later) */}
            <div className="hidden md:flex bg-gray-100 p-1 rounded-lg">
                {/* Placeholder for view buttons if needed */}
            </div>
        </div>
    );
};

export default CustomToolbar;
