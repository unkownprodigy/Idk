#include "RearboundSky.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/SpotLightComponent.h"
#include "Engine/DirectionalLight.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PostProcessVolume.h"
#include "Engine/SkyLight.h"
#include "Engine/SpotLight.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Kismet/KismetMaterialLibrary.h"
#include "Materials/MaterialParameterCollection.h"
#include "RearboundStage.h"

void URearboundSky::Find(ARearboundStage* InStage)
{
	Stage = InStage;
	UWorld* World = Stage->GetWorld();
	for (TActorIterator<ADirectionalLight> It(World); It; ++It) { Sun = It->FindComponentByClass<UDirectionalLightComponent>(); break; }
	for (TActorIterator<ASkyLight> It(World); It; ++It) { Above = It->FindComponentByClass<USkyLightComponent>(); break; }
	for (TActorIterator<AExponentialHeightFog> It(World); It; ++It) { Haze = It->FindComponentByClass<UExponentialHeightFogComponent>(); break; }
	for (TActorIterator<APostProcessVolume> It(World); It; ++It) { Lens = *It; break; }
	for (TActorIterator<ASpotLight> It(World); It; ++It) if (It->ActorHasTag(TEXT("StreetLight"))) Street.Add(It->FindComponentByClass<USpotLightComponent>());
}

void URearboundSky::Show(const rb::Sky& Sky)
{
	if (!Stage) return;
	const double High = FMath::DegreesToRadians(Sky.high), Round = FMath::DegreesToRadians(Sky.bearing);
	if (Sun)
	{
		// The game's -z is Unreal's -Y: the light shines from the sun, so the other way.
		Sun->SetWorldRotation(FVector(-FMath::Sin(Round) * FMath::Cos(High), FMath::Cos(Round) * FMath::Cos(High), -FMath::Sin(High)).Rotation());
		Sun->SetIntensity(static_cast<float>(Sky.sun + Sky.flash * 14));
		Sun->SetLightColor(Sky.flash > 0.1 ? FLinearColor(0.75f, 0.85f, 1.f) : FLinearColor(static_cast<float>(Sky.warm.x), static_cast<float>(Sky.warm.y), static_cast<float>(Sky.warm.z)));
	}
	if (Above) Above->SetIntensity(static_cast<float>(1 + 1.3 * Sky.dark + Sky.flash * 5));
	if (Haze) Haze->SetFogDensity(static_cast<float>(Sky.fog));
	if (Lens) { Lens->Settings.bOverride_AutoExposureBias = true; Lens->Settings.AutoExposureBias = static_cast<float>(Sky.bias); }
	const float Dark = static_cast<float>(Sky.dark), Wet = static_cast<float>(Sky.wet), Rain = static_cast<float>(Sky.rain);
	if (FMath::Abs(Dark - WasDark) > 0.004f || Dark == 0.f || Dark == 1.f)
	{
		if (Dark != WasDark)
		{
			for (ULightComponent* Lamp : Street) if (Lamp) { Lamp->SetIntensity(Stage->StreetLight * Dark); Lamp->SetVisibility(Dark > 0.15f); }
			if (Stage->Weather) UKismetMaterialLibrary::SetScalarParameterValue(Stage, Stage->Weather, TEXT("Dark"), Dark);
		}
		WasDark = Dark;
	}
	if (Wet != WasWet) { WasWet = Wet; if (Stage->Weather) UKismetMaterialLibrary::SetScalarParameterValue(Stage, Stage->Weather, TEXT("Wet"), Wet); }
	if (Rain != WasRain) { WasRain = Rain; if (Stage->Weather) UKismetMaterialLibrary::SetScalarParameterValue(Stage, Stage->Weather, TEXT("Rain"), Rain); }
}
