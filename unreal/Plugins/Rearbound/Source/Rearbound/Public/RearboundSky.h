// Moves the sun, the haze, the street lights and the wet as rb::Sky says. The lights themselves stand in the level.
#pragma once
#include "CoreMinimal.h"
#include "UObject/Object.h"
#include "RideMore.h"
#include "RearboundSky.generated.h"

class ARearboundStage;
class UDirectionalLightComponent;
class UExponentialHeightFogComponent;
class ULightComponent;
class USkyLightComponent;
class APostProcessVolume;

UCLASS()
class REARBOUND_API URearboundSky : public UObject
{
	GENERATED_BODY()

public:
	void Find(ARearboundStage* InStage);
	void Show(const rb::Sky& Sky);

private:
	UPROPERTY() TObjectPtr<ARearboundStage> Stage;
	UPROPERTY() TObjectPtr<UDirectionalLightComponent> Sun;
	UPROPERTY() TObjectPtr<USkyLightComponent> Above;
	UPROPERTY() TObjectPtr<UExponentialHeightFogComponent> Haze;
	UPROPERTY() TObjectPtr<APostProcessVolume> Lens;
	UPROPERTY() TArray<TObjectPtr<ULightComponent>> Street;
	float WasDark = -1.f, WasWet = -1.f, WasRain = -1.f;
};
