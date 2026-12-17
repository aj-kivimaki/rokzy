import { ContentPage } from './ContentPage';
import { PlaceholderNotice } from './PlaceholderNotice';

interface PlaceholderPageProps {
  title: string;
}

/** Temporary page body used until each page's real content stage. */
export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <ContentPage title={title}>
      <PlaceholderNotice />
    </ContentPage>
  );
}
