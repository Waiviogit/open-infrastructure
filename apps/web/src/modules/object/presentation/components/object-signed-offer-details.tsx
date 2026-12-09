'use client';

import type { ReactNode } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';

import type {
  ProjectedGalleryAlbumView,
  ProjectedGalleryPhotoView,
} from '../../domain/object-page.types';
import { ObjectDescriptionBody } from './object-description-body';

export type ObjectSignedOfferDetailsProps = {
  descriptionContent: string | null;
  previewGallery: ProjectedGalleryPhotoView[];
  galleryPhotosAlbum: ProjectedGalleryAlbumView | null;
  onOpenGalleryPhoto?: (album: ProjectedGalleryAlbumView, photoIndex: number) => void;
  agentDescription: string | null;
  /** Commitments section from the business module. */
  commitments: ReactNode;
};

const NO_PHOTOS: ProjectedGalleryPhotoView[] = [];

/**
 * Details of a signed offer / request page: the description for people, then the one for
 * AI agents, then the signed commitments.
 * @see docs/spec/obl/offer-objects.md
 */
export function ObjectSignedOfferDetails({
  descriptionContent,
  previewGallery,
  galleryPhotosAlbum,
  onOpenGalleryPhoto,
  agentDescription,
  commitments,
}: ObjectSignedOfferDetailsProps) {
  const { t } = useI18n();
  const hasDescription = Boolean(descriptionContent?.trim()) || previewGallery.length > 0;

  return (
    <div className="flex min-w-0 flex-col gap-section-y-sm">
      {hasDescription ? (
        <ObjectDescriptionBody
          descriptionContent={descriptionContent}
          galleryPhotos={previewGallery}
          galleryPhotosAlbum={galleryPhotosAlbum}
          onOpenGalleryPhoto={onOpenGalleryPhoto}
        />
      ) : null}
      {agentDescription ? (
        <section aria-labelledby="signed-offer-agent-description" className="flex min-w-0 flex-col gap-2">
          <h2
            id="signed-offer-agent-description"
            className="text-section font-display font-weight-display leading-display text-heading"
          >
            {t('object_signed_offer_agent_description_title')}
          </h2>
          <ObjectDescriptionBody descriptionContent={agentDescription} galleryPhotos={NO_PHOTOS} />
        </section>
      ) : null}
      {commitments}
    </div>
  );
}
