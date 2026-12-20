import { Card, CardContent } from '@bettergov/kapwa/card';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';

const slides = [
  'Carousel slide one',
  'Carousel slide two',
  'Carousel slide three',
];

/**
 * Retained shadcn carousel (no kapwa equivalent) restyled onto the
 * shared tokens; its prev/next buttons are the kapwa Button.
 * Embla needs the browser, so this is an Island.
 */
export default function CarouselDemo({ testId }: { testId: string }) {
  return (
    <div className="px-14" data-testid={testId}>
      <Carousel>
        <CarouselContent>
          {slides.map(label => (
            <CarouselItem key={label}>
              <Card>
                <CardContent className="py-10 text-center">{label}</CardContent>
              </Card>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  );
}
