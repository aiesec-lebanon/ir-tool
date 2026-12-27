import { useInfiniteQuery } from '@tanstack/react-query';
import { type ReactNode, useEffect, useMemo } from 'react';
import { type Overview, overview } from '../api.ts';
import { problems } from '../copy.ts';
import { Waiting } from '../frame/Frame.tsx';

type Answer = { answers: Overview['offices'] | undefined; isError: boolean; rest: ReactNode };

/** An MC and all its LCs. `rest` says that some are still to come, or did not. */
export function useOverview(mcId: number): Answer {
  const { data, isError, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = useInfiniteQuery(
    overview(mcId),
  );
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);
  const answers = useMemo(() => data?.pages.flatMap((page) => page.offices), [data]);
  const failed = isFetchNextPageError || (isError && !data);
  const rest = failed ? <p className="ae-body-sm muted">{problems.notLoaded}</p> : hasNextPage && <Waiting />;
  return { answers, isError, rest };
}
