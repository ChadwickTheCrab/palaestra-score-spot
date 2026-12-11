'use client';

import { useState, useEffect, useRef } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CurrentMeet, EventType, EVENT_CONFIG, Gymnast } from '@/types';
import { Check, ChevronRight, Trophy, AlertCircle, GripVertical } from 'lucide-react';
import { BarsPictogram, BeamPictogram, FloorPictogram, VaultPictogram } from './icons/Pictograms';

interface EventScoringProps {
  meet: CurrentMeet;
  eventOrder: EventType[];
  onSelectEvent: (event: EventType | null) => void;
  onUpdateScore: (event: EventType, gymnastId: string, score: number | null) => void;
  onEventComplete: (event: EventType) => void;
  onViewResults: () => void;
  onReorderEvents?: (newOrder: EventType[]) => void;
  onReorderGymnasts?: (event: EventType, newOrder: string[]) => void;
}

// Sortable Event Item Component
interface SortableEventItemProps {
  event: EventType;
  index: number;
  meet: CurrentMeet;
  onSelect: (event: EventType) => void;
}

function SortableEventItem({ event, index, meet, onSelect }: SortableEventItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: event });

  const config = EVENT_CONFIG[event];
  const isCompleted = meet.eventScores[event].completed;
  const scoreCount = meet.eventScores[event].scores.length;
  const totalGymnasts = meet.gymnasts.length;
  
  const Pictogram = event === 'bars' ? BarsPictogram :
                    event === 'beam' ? BeamPictogram :
                    event === 'floor' ? FloorPictogram : VaultPictogram;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative w-full p-4 rounded-xl border-2 transition-all flex items-center gap-4 bg-surface cursor-pointer
        ${isCompleted 
          ? 'border-accent/50 bg-accent/10 hover:border-accent hover:bg-accent/15' 
          : 'border-outline hover:border-accent hover:bg-accent/5'
        }`}
      onClick={() => onSelect(event)}
    >
      {isCompleted && (
        <div className="absolute top-2 right-2 w-6 h-6 bg-accent rounded-full flex items-center justify-center">
          <Check className="w-4 h-4 text-on-primary" />
        </div>
      )}
      
      {/* Drag Handle */}
      <button
        {...attributes}
        {...listeners}
        className="flex-shrink-0 text-on-surface-variant/50 hover:text-on-surface-variant cursor-grab active:cursor-grabbing p-1 touch-none"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Drag to reorder ${config.label}`}
      >
        <GripVertical className="w-5 h-5" />
      </button>
      
      <div className="flex-shrink-0">
        <Pictogram className="w-10 h-10 text-on-surface" />
      </div>
      
      <div className="flex-1 text-left">
        <div className="font-semibold text-on-surface">{config.label}</div>
        {!isCompleted && (
          <div className="text-xs text-on-surface-variant">
            {scoreCount}/{totalGymnasts} scored
          </div>
        )}
        {isCompleted && (
          <div className="text-xs text-accent font-medium">
            Complete ✓ · tap to edit
          </div>
        )}
      </div>
    </div>
  );
}

// Sortable Gymnast Item Component
interface SortableGymnastItemProps {
  gymnast: Gymnast;
  index: number;
  scoreValue: string;
  onScoreChange: (gymnastId: string, value: string) => void;
}

function SortableGymnastItem({ gymnast, index, scoreValue, onScoreChange }: SortableGymnastItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: gymnast.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="card elevation-1 p-4 flex items-center gap-4"
    >
      {/* Drag Handle */}
      <button
        {...attributes}
        {...listeners}
        className="flex-shrink-0 text-on-surface-variant/50 hover:text-on-surface-variant cursor-grab active:cursor-grabbing p-1 touch-none"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Drag to reorder ${gymnast.name}`}
      >
        <GripVertical className="w-5 h-5" />
      </button>

      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-surface-variant flex items-center justify-center
                      text-sm font-bold text-on-surface-variant">
        {index + 1}
      </div>

      <div className="flex-1">
        <p className="font-medium text-on-surface">{gymnast.name}</p>
      </div>

      <div className="flex-shrink-0">
        <div className="relative">
          <input
            type="tel"
            inputMode="numeric"
            value={scoreValue}
            onChange={(e) => onScoreChange(gymnast.id, e.target.value)}
            placeholder="000"
            className="w-24 py-2.5 px-3 bg-surface-variant border-2 border-outline rounded-lg
                       text-center font-mono text-lg font-semibold text-on-surface
                       focus:border-accent focus:outline-none transition-colors
                       placeholder:text-on-surface-variant/30"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant/50">
            /10
          </span>
        </div>
      </div>
    </div>
  );
}

export function EventScoring({
  meet,
  eventOrder,
  onSelectEvent,
  onUpdateScore,
  onEventComplete,
  onViewResults,
  onReorderEvents,
  onReorderGymnasts,
}: EventScoringProps) {
  const [activeEvent, setActiveEvent] = useState<EventType | null>(meet.activeEvent);
  const [items, setItems] = useState<EventType[]>(eventOrder);
  const [gymnastItems, setGymnastItems] = useState<string[]>([]);
  const [rawInputs, setRawInputs] = useState<Record<string, string>>({}); // keyed by `${event}:${gymnastId}`
  const inputTimeouts = useRef<Record<string, NodeJS.Timeout>>({}); // keyed by `${event}:${gymnastId}`

  // Sync items with prop changes
  useEffect(() => {
    setItems(eventOrder);
  }, [eventOrder]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      Object.values(inputTimeouts.current).forEach(timeout => clearTimeout(timeout));
    };
  }, []);

  useEffect(() => {
    setActiveEvent(meet.activeEvent);
  }, [meet.activeEvent]);

  // Sync gymnast items when active event changes
  useEffect(() => {
    if (activeEvent) {
      const order = meet.eventScores[activeEvent].gymnastOrder;
      // Ensure all current gymnasts are in the order (in case group was edited)
      const currentIds = meet.gymnasts.map(g => g.id);
      const filteredOrder = order.filter(id => currentIds.includes(id));
      const newIds = currentIds.filter(id => !order.includes(id));
      setGymnastItems([...filteredOrder, ...newIds]);
    }
  }, [activeEvent, meet.gymnasts, meet.eventScores]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setItems((items) => {
        const oldIndex = items.indexOf(active.id as EventType);
        const newIndex = items.indexOf(over.id as EventType);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        
        // Call parent callback with new order
        onReorderEvents?.(newOrder);
        
        return newOrder;
      });
    }
  };

  const handleEventClick = (event: EventType) => {
    setActiveEvent(event);
    onSelectEvent(event);
  };

  const handleGymnastDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id && activeEvent) {
      setGymnastItems((items) => {
        const oldIndex = items.indexOf(active.id as string);
        const newIndex = items.indexOf(over.id as string);
        const newOrder = arrayMove(items, oldIndex, newIndex);
        
        // Call parent callback with new order
        onReorderGymnasts?.(activeEvent, newOrder);
        
        return newOrder;
      });
    }
  };

  // Auto-format score input while still allowing manual decimals like 9.350
  const formatScoreInput = (input: string): string | null => {
    const trimmed = input.trim();
    if (trimmed === '') return null;

    const commitValue = (value: number): string | null => {
      if (isNaN(value)) return null;
      const clamped = Math.max(0, Math.min(value, 10));
      return clamped.toFixed(3);
    };

    // If the user explicitly entered a decimal (e.g., 9.350) respect it
    if (trimmed.includes('.')) {
      const decimalPattern = /^(?:\d{0,2})(?:\.\d{0,3})?$/;
      if (decimalPattern.test(trimmed)) {
        return commitValue(parseFloat(trimmed));
      }
      return null;
    }

    // Otherwise fall back to smart digit parsing
    const digits = trimmed.replace(/\D/g, '');
    if (digits === '') return null;

    if (digits === '10') {
      return commitValue(10);
    }

    // Normalize to at most 4 digits so we only keep thousandths precision
    const normalized = digits.slice(0, 4);

    if (normalized.length === 1) {
      return commitValue(parseFloat(`${normalized}.000`));
    }

    const scale = Math.pow(10, normalized.length - 1);
    const value = parseInt(normalized, 10) / scale;
    return commitValue(value);
  };

  const handleScoreChange = (gymnastId: string, value: string) => {
    if (!activeEvent) return;
    
    const inputKey = `${activeEvent}:${gymnastId}`;
    
    if (value === '' || value === '.') {
      setRawInputs(prev => ({ ...prev, [inputKey]: '' }));
      onUpdateScore(activeEvent, gymnastId, null);
      // Clear any pending timeout
      if (inputTimeouts.current[inputKey]) {
        clearTimeout(inputTimeouts.current[inputKey]);
        delete inputTimeouts.current[inputKey];
      }
      return;
    }
    
    // Store raw input
    setRawInputs(prev => ({ ...prev, [inputKey]: value }));
    
    // Clear existing timeout for this gymnast+event
    if (inputTimeouts.current[inputKey]) {
      clearTimeout(inputTimeouts.current[inputKey]);
    }
    
    // Set new timeout to format after 800ms of no typing
    inputTimeouts.current[inputKey] = setTimeout(() => {
      const formattedValue = formatScoreInput(value);
      if (formattedValue) {
        const score = parseFloat(formattedValue);
        if (!isNaN(score) && score >= 0 && score <= 10) {
          onUpdateScore(activeEvent, gymnastId, Math.round(score * 1000) / 1000);
          setRawInputs(prev => ({ ...prev, [inputKey]: '' }));
        }
      } else {
        // Fallback: try direct parse
        const score = parseFloat(value);
        if (!isNaN(score) && score >= 0 && score <= 10) {
          onUpdateScore(activeEvent, gymnastId, Math.round(score * 1000) / 1000);
          setRawInputs(prev => ({ ...prev, [inputKey]: '' }));
        }
      }
      delete inputTimeouts.current[inputKey];
    }, 800);
  };

  const getScoreValue = (gymnastId: string): string => {
    if (!activeEvent) return '';
    
    const inputKey = `${activeEvent}:${gymnastId}`;
    // Return raw input while typing, otherwise formatted score
    if (rawInputs[inputKey] !== undefined && rawInputs[inputKey] !== '') {
      return rawInputs[inputKey];
    }
    const score = meet.eventScores[activeEvent].scores.find(
      s => s.gymnastId === gymnastId
    )?.score;
    return score !== undefined ? score.toString() : '';
  };

  const isEventFullyScored = (event: EventType): boolean => {
    return meet.gymnasts.every(g => 
      meet.eventScores[event].scores.some(s => s.gymnastId === g.id)
    );
  };

  const completedCount = items.filter(e => meet.eventScores[e].completed).length;
  const allComplete = completedCount === 4;

  return (
    <div className="space-y-6 pb-24">
      {/* Progress Header */}
      <div className="card elevation-1 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-on-surface">Event Progress</h2>
          <span className="text-sm text-accent font-semibold">
            {completedCount}/4 Complete
          </span>
        </div>
        
        {/* Progress Bar */}
        <div className="h-2 bg-surface-variant rounded-full overflow-hidden">
          <div 
            className="h-full bg-accent transition-all duration-500"
            style={{ width: `${(completedCount / 4) * 100}%` }}
          />
        </div>

        {allComplete && (
          <button
            onClick={onViewResults}
            className="w-full mt-4 py-3 bg-accent text-on-primary rounded-lg font-semibold
                       flex items-center justify-center gap-2 animate-pulse"
          >
            <Trophy className="w-5 h-5" />
            View Results
          </button>
        )}
      </div>

      {/* Event Selection */}
      {!activeEvent && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm uppercase tracking-wider text-on-surface-variant">
              Select Event to Score
            </h3>
            {onReorderEvents && (
              <span className="text-xs text-on-surface-variant/70">
                Drag to reorder
              </span>
            )}
          </div>
          
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext 
              items={items} 
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {items.map((event, index) => (
                  <SortableEventItem
                    key={event}
                    event={event}
                    index={index}
                    meet={meet}
                    onSelect={handleEventClick}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}

      {/* Active Event Scoring */}
      {activeEvent && (
        <div className="space-y-4 animate-slide-up">
          {/* Event Header */}
          <div className={`p-4 rounded-xl bg-gradient-to-r ${EVENT_CONFIG[activeEvent].bgGradient} border border-outline/30`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {activeEvent === 'bars' && <BarsPictogram className="w-10 h-10 text-on-surface" />}
                {activeEvent === 'beam' && <BeamPictogram className="w-10 h-10 text-on-surface" />}
                {activeEvent === 'floor' && <FloorPictogram className="w-10 h-10 text-on-surface" />}
                {activeEvent === 'vault' && <VaultPictogram className="w-10 h-10 text-on-surface" />}
                <div>
                  <h3 className="text-xl font-bold text-on-surface">
                    {EVENT_CONFIG[activeEvent].label}
                  </h3>
                  <p className="text-sm text-on-surface-variant">
                    {meet.eventScores[activeEvent].completed
                      ? 'Completed — changes save automatically'
                      : 'Enter scores for each gymnast'}
                  </p>
                </div>
              </div>
              
              <button
                onClick={() => {
                  setActiveEvent(null);
                  onSelectEvent(null);
                }}
                className="text-sm text-on-surface-variant hover:text-on-surface px-3 py-1.5 rounded-lg
                           hover:bg-surface-variant transition-colors"
              >
                Back
              </button>
            </div>
          </div>

          {/* Gymnast Score Inputs */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-sm font-medium text-on-surface">Gymnasts</h4>
              {onReorderGymnasts && (
                <span className="text-xs text-on-surface-variant/70">
                  Drag to reorder
                </span>
              )}
            </div>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleGymnastDragEnd}
            >
              <SortableContext
                items={gymnastItems}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3">
                  {gymnastItems.map((gymnastId, index) => {
                    const gymnast = meet.gymnasts.find(g => g.id === gymnastId);
                    if (!gymnast) return null;
                    return (
                      <SortableGymnastItem
                        key={gymnast.id}
                        gymnast={gymnast}
                        index={index}
                        scoreValue={getScoreValue(gymnast.id)}
                        onScoreChange={handleScoreChange}
                      />
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          </div>

          {/* Quick Entry Hint */}
          <div className="text-center">
            <p className="text-xs text-on-surface-variant/70">
              Quick entry: Type 956, wait, becomes 9.56
            </p>
          </div>

          {/* Complete Event Button */}
          <div className="pt-4 space-y-3">
            {meet.eventScores[activeEvent].completed ? (
              <button
                onClick={() => {
                  setActiveEvent(null);
                  onSelectEvent(null);
                }}
                className="w-full py-4 bg-accent text-on-primary rounded-xl font-semibold
                           flex items-center justify-center gap-2 shadow-lg shadow-accent/20"
              >
                <Check className="w-5 h-5" />
                Done Editing {EVENT_CONFIG[activeEvent].label}
                <ChevronRight className="w-5 h-5" />
              </button>
            ) : isEventFullyScored(activeEvent) ? (
              <button
                onClick={() => {
                  onEventComplete(activeEvent);
                  setActiveEvent(null);
                }}
                className="w-full py-4 bg-accent text-on-primary rounded-xl font-semibold
                           flex items-center justify-center gap-2 shadow-lg shadow-accent/20"
              >
                <Check className="w-5 h-5" />
                Mark {EVENT_CONFIG[activeEvent].label} Complete
                <ChevronRight className="w-5 h-5" />
              </button>
            ) : (
              <div className="flex items-center gap-2 p-4 bg-warning/10 border border-warning/30 rounded-xl">
                <AlertCircle className="w-5 h-5 text-warning flex-shrink-0" />
                <p className="text-sm text-warning">
                  Enter all scores before completing this event
                </p>
              </div>
            )}
            
            {!meet.eventScores[activeEvent].completed && (
              <button
                onClick={() => {
                  setActiveEvent(null);
                  onSelectEvent(null);
                }}
                className="w-full py-3 text-on-surface-variant hover:text-on-surface
                           rounded-xl font-medium transition-colors"
              >
                Save & Continue Later
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}