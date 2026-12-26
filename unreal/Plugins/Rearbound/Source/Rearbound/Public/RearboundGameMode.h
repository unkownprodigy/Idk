#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/SaveGame.h"
#include "RearboundGameMode.generated.h"

/** What is kept between rides. */
UCLASS()
class REARBOUND_API URearboundSave : public USaveGame
{
	GENERATED_BODY()

public:
	UPROPERTY() double Cash = 0;
	UPROPERTY() double Best = 0;
	UPROPERTY() int32 Bike = 0;
	UPROPERTY() int32 Motor = 2;
	UPROPERTY() int32 View = 0;
	UPROPERTY() bool bHelp = true;
	UPROPERTY() bool bMusic = true;
};

UCLASS()
class REARBOUND_API ARearboundGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ARearboundGameMode();
};

/** Speed, the combo and his balance, small in the top left corner so that nothing covers the ride. */
UCLASS()
class REARBOUND_API ARearboundHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;
};
