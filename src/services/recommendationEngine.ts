import { Movie, WatchHistoryItem, WatchlistItem, RecommendedMovie, GenreType } from '../types';

export interface TasteProfile {
  topGenres: { genre: GenreType; percentage: number; count: number }[];
  totalWatched: number;
  totalWatchlist: number;
  favoriteDirector?: string;
  hasSufficientData: boolean;
}

export interface RecommendationResults {
  topPicks: RecommendedMovie[];
  becauseYouWatched?: {
    sourceMovie: { id: string; title: string };
    recommendations: RecommendedMovie[];
  };
  becauseOfWatchlist?: {
    sourceMovie: { id: string; title: string };
    recommendations: RecommendedMovie[];
  };
  continueWatching: {
    movie: Movie;
    progressSeconds: number;
    progressPercentage: number;
    watchedAt: string;
  }[];
  tasteProfile: TasteProfile;
}

/**
 * Computes personalized recommendations based on watch history and watchlist.
 */
export function computePersonalizedRecommendations(
  movies: Movie[],
  watchHistory: WatchHistoryItem[],
  watchlist: WatchlistItem[],
  manualFavoriteGenres: GenreType[] = []
): RecommendationResults {
  // 1. Compute Genre Weights
  const genreWeights: Record<string, number> = {
    Action: 1,
    Comedy: 1,
    Horror: 1,
    'Sci-Fi': 1,
    Drama: 1,
    Thriller: 1
  };

  // Tally watched films
  watchHistory.forEach(item => {
    const g = item.genre;
    if (g && genreWeights[g] !== undefined) {
      genreWeights[g] += item.completed ? 5 : 3;
    }
  });

  // Tally watchlist films
  watchlist.forEach(item => {
    const movie = movies.find(m => m.id === item.movieId);
    const g = movie?.genre || item.genre;
    if (g && genreWeights[g] !== undefined) {
      genreWeights[g] += 2.5;
    }
  });

  // Tally manual favorite genre quiz picks
  manualFavoriteGenres.forEach(g => {
    if (genreWeights[g] !== undefined) {
      genreWeights[g] += 4;
    }
  });

  // Directors & Cast affinities
  const directorCounts: Record<string, number> = {};
  const watchedMovieIds = new Set(watchHistory.map(w => w.movieId));
  const watchlistMovieIds = new Set(watchlist.map(w => w.movieId));

  movies.forEach(m => {
    if (watchedMovieIds.has(m.id) || watchlistMovieIds.has(m.id)) {
      if (m.director) {
        directorCounts[m.director] = (directorCounts[m.director] || 0) + 1;
      }
    }
  });

  // Calculate Top Genres & Taste Profile
  const totalWeight = Object.values(genreWeights).reduce((a, b) => a + b, 0);
  const sortedGenres = (Object.keys(genreWeights) as GenreType[])
    .map(genre => ({
      genre,
      count: Math.round(genreWeights[genre]),
      percentage: Math.round((genreWeights[genre] / totalWeight) * 100)
    }))
    .sort((a, b) => b.percentage - a.percentage);

  const mostWatchedDirector = Object.entries(directorCounts)
    .sort(([, a], [, b]) => b - a)[0]?.[0];

  const hasSufficientData = watchHistory.length > 0 || watchlist.length > 0 || manualFavoriteGenres.length > 0;

  // 2. Score candidate movies
  const candidates = movies.map(movie => {
    const isWatched = watchedMovieIds.has(movie.id);
    const inWatchlist = watchlistMovieIds.has(movie.id);

    // Baseline from movie's curated quality rating (1-10 scaled to 50-70)
    let score = 50 + (movie.rating * 2.2);

    // Genre alignment boost (up to +24 points)
    const genreShare = (genreWeights[movie.genre] || 1) / totalWeight;
    score += Math.min(24, genreShare * 70);

    // Director overlap boost (+5 points)
    if (movie.director && directorCounts[movie.director]) {
      score += 5;
    }

    // Release year recency bonus (+3 points)
    if (movie.releaseYear >= 2024) {
      score += 3;
    }

    // Featured premiere bonus (+2 points)
    if (movie.isFeatured) {
      score += 2;
    }

    // Penalize slightly if already in watchlist (so we show novel discoveries) or already watched
    if (isWatched) {
      score -= 15;
    }

    // Cap between 74 and 99%
    const finalPercentage = Math.min(99, Math.max(74, Math.round(score)));

    // Generate personalized contextual reasoning
    let matchReason = `Matches your affinity for ${movie.genre}`;
    const affinityTags: string[] = [`${movie.genre} Pick`];

    // Check if directly related to a watched movie
    const relatedWatched = watchHistory.find(w => w.genre === movie.genre && w.movieId !== movie.id);
    const relatedWatchlist = watchlist.find(w => w.genre === movie.genre && w.movieId !== movie.id);

    if (relatedWatched) {
      matchReason = `Because you streamed "${relatedWatched.movieTitle}"`;
      affinityTags.push('History Synergy');
    } else if (relatedWatchlist) {
      matchReason = `Based on "${relatedWatchlist.movieTitle}" in your Watchlist`;
      affinityTags.push('Watchlist Match');
    } else if (movie.rating >= 8.5) {
      matchReason = `Critically acclaimed ${movie.genre} masterwork (${movie.rating}/10)`;
      affinityTags.push('Top Rated');
    }

    if (movie.director && directorCounts[movie.director]) {
      matchReason = `Directed by ${movie.director} (from your watch history)`;
      affinityTags.push('Director Match');
    }

    return {
      movie,
      matchScore: finalPercentage,
      matchReason,
      affinityTags
    };
  });

  // Sort candidates by matchScore descending
  const topPicks = candidates
    .filter(c => !watchedMovieIds.has(c.movie.id)) // Prefer unwatched for discovery
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 10);

  // If topPicks is small (e.g. user watched everything), include unwatched or best match
  const fallbackTopPicks = topPicks.length >= 3 ? topPicks : candidates.sort((a, b) => b.matchScore - a.matchScore).slice(0, 6);

  // 3. "Because You Watched" section based on most recently watched movie
  let becauseYouWatched: RecommendationResults['becauseYouWatched'] = undefined;
  if (watchHistory.length > 0) {
    const lastWatched = watchHistory[0]; // most recent
    const sourceMovie = movies.find(m => m.id === lastWatched.movieId);
    
    if (sourceMovie) {
      const similar = candidates
        .filter(c => c.movie.id !== sourceMovie.id && (c.movie.genre === sourceMovie.genre || c.movie.director === sourceMovie.director))
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, 6);

      if (similar.length > 0) {
        becauseYouWatched = {
          sourceMovie: { id: sourceMovie.id, title: sourceMovie.title },
          recommendations: similar
        };
      }
    }
  }

  // 4. "Because of Your Watchlist" section based on first watchlist item
  let becauseOfWatchlist: RecommendationResults['becauseOfWatchlist'] = undefined;
  if (watchlist.length > 0) {
    const targetWatchlist = watchlist[0];
    const sourceMovie = movies.find(m => m.id === targetWatchlist.movieId);

    if (sourceMovie) {
      const similar = candidates
        .filter(c => c.movie.id !== sourceMovie.id && !watchlistMovieIds.has(c.movie.id) && c.movie.genre === sourceMovie.genre)
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, 6);

      if (similar.length > 0) {
        becauseOfWatchlist = {
          sourceMovie: { id: sourceMovie.id, title: sourceMovie.title },
          recommendations: similar
        };
      }
    }
  }

  // 5. "Continue Watching / Jump Back In"
  const continueWatching = watchHistory
    .filter(h => !h.completed && (h.progressSeconds || 0) > 10)
    .map(h => {
      const movie = movies.find(m => m.id === h.movieId);
      if (!movie) return null;
      const progressSecs = h.progressSeconds || 0;
      const totalSecs = (movie.durationMinutes || 100) * 60;
      const pct = Math.min(99, Math.round((progressSecs / totalSecs) * 100));
      return {
        movie,
        progressSeconds: progressSecs,
        progressPercentage: Math.max(5, pct),
        watchedAt: h.watchedAt
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .slice(0, 6);

  return {
    topPicks: fallbackTopPicks,
    becauseYouWatched,
    becauseOfWatchlist,
    continueWatching,
    tasteProfile: {
      topGenres: sortedGenres,
      totalWatched: watchHistory.length,
      totalWatchlist: watchlist.length,
      favoriteDirector: mostWatchedDirector,
      hasSufficientData
    }
  };
}
