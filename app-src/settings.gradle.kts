pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "wanyou-guide"

include(
    ":app",
    ":core:model",
    ":core:poi",
    ":core:geo",
    ":core:explore",
    ":core:data",
    ":core:ui",
    ":feature:map",
    ":feature:checkin",
    ":feature:progress",
    ":feature:settings",
)
