import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { apiErrorMessage } from '@/api/errors';
import { ArticleEditor, type SaveIntent } from '@/components/newsroom/ArticleEditor';
import { useCreateArticle } from '@/features/newsroom/hooks';
import type { NewsWritePayload } from '@/features/newsroom/types';
import { useT } from '@/i18n';
import { useEdition } from '@/stores/preferences.store';

export default function NewArticleScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const create = useCreateArticle();
  const [notice, setNotice] = useState<string | null>(null);

  const submit = (body: NewsWritePayload | FormData, intent: SaveIntent) => {
    setNotice(null);
    create.mutate(body, {
      onSuccess: (article) => {
        // A draft continues in the saved article's editor, so the next save updates it
        // instead of creating a duplicate. Anything else returns to My articles.
        if (intent === 'draft') {
          router.replace({
            pathname: '/newsroom/[slug]/edit',
            params: { slug: article.slug, edition: article.edition, notice: t('draftSaved') },
          });
        } else {
          router.back();
        }
      },
      onError: (error) => setNotice(apiErrorMessage(error, edition)),
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: t('newArticle') }} />
      <ArticleEditor articleEdition={edition} onSubmit={submit} submitting={create.isPending} notice={notice} />
    </>
  );
}
