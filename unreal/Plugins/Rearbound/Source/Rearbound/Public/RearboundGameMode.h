#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/SaveGame.h"
#include "RearboundGameMode.generated.h"

class UFont;

/** What is kept between rides: the numbers of rb::World::kept by their names. */
UCLASS()
class REARBOUND_API URearboundSave : public USaveGame
{
	GENERATED_BODY()

public:
	UPROPERTY() TMap<FString, double> Kept;
};

UCLASS()
class REARBOUND_API ARearboundGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ARearboundGameMode();
};

/** While riding, a few words in the top left corner and nothing else. And the menus, black and silver. */
UCLASS()
class REARBOUND_API ARearboundHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;
	/** Which row of the menu is there on the screen, or INDEX_NONE. */
	int32 RowAt(float X, float Y) const;

private:
	TArray<FVector4f> Places; // of the rows as they were last drawn: left, top, right, bottom; the first is row `FirstPlace`
	int32 FirstPlace = 0;
	void DrawPads(const class ABikePawn& Pawn, UFont* Font, float Size);
	void DrawRound(float X, float Y, float Round, const FLinearColor& Colour);
	void DrawRide(const class ABikePawn& Pawn, UFont* Font, float Size);
	void DrawMenu(const class ABikePawn& Pawn, UFont* Font, float Size);
	float Wrap(const FString& Text, const FLinearColor& Colour, float Left, float Top, float Wide, UFont* Font, float Scale);
};
