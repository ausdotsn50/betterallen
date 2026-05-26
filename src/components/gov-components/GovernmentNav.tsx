import * as LucideIcons from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Heading } from '../ui/Heading';
import { Text } from '../ui/Text';
import { useLocation } from 'react-router-dom';
import classNames from 'classnames';
import { governmentCategories } from '../../data/yamlLoader';
import type { Category } from '../../data/yamlLoader';

interface GovernmentNavProps {
  variant?: 'homepage' | 'internal';
}

const getIcon = (iconName: string, className = 'h-5 w-5') => {
  const IconComponent = LucideIcons[
    iconName as keyof typeof LucideIcons
  ] as React.ComponentType<{ className?: string }>;
  return IconComponent ? <IconComponent className={className} /> : null;
};

const GovernmentNav: React.FC<GovernmentNavProps> = ({
  variant = 'internal',
}) => {
  const location = useLocation();
  const currentPath = location.pathname;
  const categories = governmentCategories.categories as Category[];

  return (
    <>
      <div className="hidden md:grid grid-cols-3 gap-4">
        {categories.map(cat => {
          const path = `/government/${cat.slug}`;
          const isActive = currentPath.startsWith(path);
          return (
            <Link
              key={cat.slug}
              to={path}
              aria-label={`View ${cat.category}`}
              className={classNames(
                'group relative flex min-h-40 flex-col justify-between rounded-2xl border p-4 transition-all duration-300',
                isActive
                  ? 'bg-primary-100 border-primary-200 shadow-sm text-primary-900'
                  : 'hover:border-primary-200 border-gray-200 bg-white text-gray-900 shadow-sm hover:shadow-sm'
              )}
              state={{ scrollToContent: true }}
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div
                    className={classNames(
                      'rounded-xl p-2.5 shadow-sm transition-colors',
                      isActive
                        ? 'bg-white/20 text-primary-600'
                        : 'bg-primary-50 text-primary-600 border-primary-500'
                    )}
                    aria-hidden="true"
                  >
                    {getIcon(cat.icon)}
                  </div>
                  {cat.tag && (
                    <span
                      className={classNames(
                        'text-[10px] font-bold tracking-[0.2em] uppercase',
                        isActive ? 'text-primary-900' : 'text-gray-400'
                      )}
                    >
                      {cat.tag}
                    </span>
                  )}
                </div>
                <Heading
                  level={4}
                  className={classNames(
                    'text-xl leading-tight tracking-tight',
                    isActive ? 'text-primary-900' : 'text-gray-900'
                  )}
                >
                  {cat.category}
                </Heading>
              </div>
              <div className="mt-6 flex items-center justify-between">
                <Text
                  className={classNames(
                    'line-clamp-2 pr-6 text-xs leading-relaxed font-medium',
                    isActive ? 'text-primary-900' : 'text-gray-500'
                  )}
                >
                  {cat.description}
                </Text>
                <ChevronRight
                  className={classNames(
                    'h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1',
                    isActive ? 'text-primary-900' : 'text-gray-400'
                  )}
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </div>

      {/* ── Mobile View ── */}
      <div className="md:hidden">
        {variant === 'homepage' ? (
          <div className="flex flex-col gap-3">
            {categories.map(cat => {
              const path = `/government/${cat.slug}`;
              return (
                <Link
                  key={cat.slug}
                  to={path}
                  className="flex items-center gap-4 p-4 bg-white border
                  rounded-2xl hover:border-primary-200 border-gray-200
                  text-gray-900 shadow-sm hover:shadow-sm"
                >
                  <div className="bg-primary-50 p-2.5 rounded-xl text-primary-600 shrink-0">
                    {getIcon(cat.icon, 'h-6 w-6')}
                  </div>
                  <div className="flex-1 min-w-0">
                    {cat.tag && (
                      <span className="text-[10px] font-bold uppercase tracking-widest text-primary-600">
                        {cat.tag}
                      </span>
                    )}
                    <Heading
                      level={4}
                      className="text-base font-bold text-gray-900 truncate"
                    >
                      {cat.category}
                    </Heading>
                  </div>
                  <ChevronRight className="h-5 w-5 text-gray-400" />
                </Link>
              );
            })}
          </div>
        ) : (
          /* INTERNAL: Horizontal Accordion */
          <div className="flex md:hidden flex-row gap-2 h-44 overflow-hidden">
            {categories.map(cat => {
              const path = `/government/${cat.slug}`;
              const isActive = currentPath.startsWith(path);
              return (
                <Link
                  key={cat.slug}
                  to={path}
                  state={{ scrollToContent: true }}
                  aria-label={`View ${cat.category} - ${cat.description}`}
                  aria-current={isActive ? 'page' : undefined}
                  className={classNames(
                    'group relative flex flex-col rounded-2xl border-2 p-3 overflow-hidden',
                    'transition-[flex-grow,background-color,border-color,box-shadow] duration-400 ease-in-out',
                    isActive
                      ? 'flex-1 bg-primary-100 border-primary-500 shadow-lg'
                      : 'flex-[0_0_2.75rem] border-gray-200 bg-white shadow-sm hover:border-primary-400 hover:bg-primary-50/60'
                  )}
                >
                  {/* ── Collapsed state: centered icon + vertical label ── */}
                  <div
                    className={classNames(
                      'absolute inset-0 flex flex-col items-center justify-right gap-2 pt-1',
                      'transition-opacity duration-300',
                      isActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    )}
                    aria-hidden="true"
                  >
                    <div className="rounded-xl bg-primary-50 p-2 text-primary-600">
                      {getIcon(cat.icon)}
                    </div>
                    <span
                      className="text-[9px] font-bold tracking-widest uppercase text-gray-500 whitespace-nowrap select-none"
                      style={{
                        writingMode: 'vertical-rl',
                        transform: 'rotate(180deg)',
                      }}
                    >
                      {cat.category}
                    </span>
                  </div>

                  {/* ── Expanded state: full card content ── */}
                  <div
                    className={classNames(
                      'flex flex-col justify-between h-full min-w-0',
                      'transition-opacity duration-300',
                      isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div
                        className="rounded-xl bg-white/30 p-2 text-primary-900 shrink-0"
                        aria-hidden="true"
                      >
                        {getIcon(cat.icon, 'h-4 w-4')}
                      </div>
                      {cat.tag && (
                        <span className="text-[9px] font-bold tracking-[0.15em] uppercase text-primary-700 whitespace-nowrap truncate">
                          {cat.tag}
                        </span>
                      )}
                    </div>

                    <Heading
                      level={3}
                      className="mt-2 text-sm leading-tight font-extrabold tracking-tight text-primary-900 line-clamp-2"
                    >
                      {cat.category}
                    </Heading>

                    <div className="mt-auto flex items-end justify-between gap-1">
                      <Text className="text-[10px] leading-snug font-medium text-primary-800 line-clamp-3 pr-1">
                        {cat.description}
                      </Text>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-primary-700"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};

export default GovernmentNav;
