
import { prisma } from "../../lib/prisma.js";
import {
  ContentVisibility,
  PublishState,
  UserStatus,
} from "../../../generated/prisma/client.js";

const countCountries = (locations: { location: string | null }[]) => {
  const countries = new Set<string>();

  for (const { location } of locations) {
    const country = location?.split(",").pop()?.trim().toLowerCase();

    if (country) countries.add(country);
  }

  return countries.size;
};

export const getDashboardData = async () => {
  const [
    recentCases,
    trendingTheories,
    recentComments,
    stats,
    activeInvestigations,
    caseLocations,
  ] = await Promise.all([
    // Only published cases from active users
    prisma.case.findMany({
      where: {
        publishState: PublishState.PUBLISHED,
        user: {
          is: {
            status: UserStatus.ACTIVE,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
          },
        },
        _count: {
          select: { theories: true },
        },
      },
    }),

    // Only visible theories attached to public cases
    prisma.theory.findMany({
      where: {
        visibility: ContentVisibility.VISIBLE,
        user: {
          is: {
            status: UserStatus.ACTIVE,
          },
        },
        case: {
          is: {
            publishState: PublishState.PUBLISHED,
            user: {
              is: {
                status: UserStatus.ACTIVE,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
          },
        },
        case: {
          select: {
            id: true,
            title: true,
          },
        },
        _count: {
          select: {
            upvotes: true,
            comments: true,
          },
        },
      },
    }),

    // Only visible comments on visible theories and published cases
    prisma.comment.findMany({
      where: {
        visibility: ContentVisibility.VISIBLE,
        user: {
          is: {
            status: UserStatus.ACTIVE,
          },
        },
        theory: {
          is: {
            visibility: ContentVisibility.VISIBLE,
            user: {
              is: {
                status: UserStatus.ACTIVE,
              },
            },
            case: {
              is: {
                publishState: PublishState.PUBLISHED,
                user: {
                  is: {
                    status: UserStatus.ACTIVE,
                  },
                },
              },
            },
          },
        },
      },
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            avatar: true,
          },
        },
        theory: {
          select: {
            id: true,
            case: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        },
      },
    }),

    // Public statistics only
    prisma.$transaction([
      prisma.case.count({
        where: {
          publishState: PublishState.PUBLISHED,
          user: {
            is: {
              status: UserStatus.ACTIVE,
            },
          },
        },
      }),

      prisma.theory.count({
        where: {
          visibility: ContentVisibility.VISIBLE,
          user: {
            is: {
              status: UserStatus.ACTIVE,
            },
          },
          case: {
            is: {
              publishState: PublishState.PUBLISHED,
              user: {
                is: {
                  status: UserStatus.ACTIVE,
                },
              },
            },
          },
        },
      }),

      prisma.user.count({
        where: {
          status: UserStatus.ACTIVE,
        },
      }),
    ]),

    // Only public active investigations
    prisma.case.count({
      where: {
        publishState: PublishState.PUBLISHED,
        investigationStatus: "OPEN",
        user: {
          is: {
            status: UserStatus.ACTIVE,
          },
        },
      },
    }),

    // Locations from public cases only
    prisma.case.findMany({
      where: {
        publishState: PublishState.PUBLISHED,
        user: {
          is: {
            status: UserStatus.ACTIVE,
          },
        },
      },
      select: {
        location: true,
      },
    }),
  ]);

  return {
    recentCases: recentCases.map(({ user, ...rest }) => ({
      ...rest,
      author: {
        id: user.id,
        name: user.name,
        username: user.username,
        avatarUrl: user.avatar,
      },
    })),

    trendingTheories: trendingTheories.map(
      ({ user, _count, ...rest }) => ({
        ...rest,
        author: {
          id: user.id,
          name: user.name,
          username: user.username,
          avatarUrl: user.avatar,
        },
        _count: {
          theoryUpvotes: _count.upvotes,
          comments: _count.comments,
        },
      }),
    ),

    recentActivity: recentComments.map((comment) => ({
      id: comment.id,
      type: "COMMENT" as const,
      author: {
        id: comment.user.id,
        name: comment.user.name,
        username: comment.user.username,
        avatarUrl: comment.user.avatar,
      },
      caseTitle: comment.theory?.case?.title,
      createdAt: comment.createdAt,
    })),

    stats: {
      totalCases: stats[0],
      totalTheories: stats[1],
      totalUsers: stats[2],
      activeInvestigations,
      countriesInvolved: countCountries(caseLocations),
      communityMembers: stats[2],
    },
  };
};
