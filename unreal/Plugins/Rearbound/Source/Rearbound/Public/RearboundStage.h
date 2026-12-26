// Stands in the level and holds what the game needs to load. Content/Python/rearbound_setup.py fills it in.
#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RearboundStage.generated.h"

class UMaterialInterface;
class UMaterialParameterCollection;
class USkeletalMesh;
class USoundBase;
class UStaticMesh;

UCLASS()
class REARBOUND_API ARearboundStage : public AActor
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") TMap<FName, TObjectPtr<UStaticMesh>> Meshes;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") TMap<FName, TObjectPtr<USoundBase>> Sounds;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") TMap<FName, TObjectPtr<UMaterialInterface>> Materials;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") TObjectPtr<USkeletalMesh> Rider;
	/** "Wet" and "Dark", which every material of the world reads. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") TObjectPtr<UMaterialParameterCollection> Weather;
	/** The brightest a street light gets, in candelas. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") float StreetLight = 1700.f;

	UFUNCTION(BlueprintCallable, Category = "Rearbound") void AddMesh(FName Name, UStaticMesh* Asset) { Meshes.Add(Name, Asset); }
	UFUNCTION(BlueprintCallable, Category = "Rearbound") void AddSound(FName Name, USoundBase* Asset) { Sounds.Add(Name, Asset); }
	UFUNCTION(BlueprintCallable, Category = "Rearbound") void AddMaterial(FName Name, UMaterialInterface* Asset) { Materials.Add(Name, Asset); }
	UStaticMesh* Mesh(const TCHAR* Name) const { const TObjectPtr<UStaticMesh>* Found = Meshes.Find(FName(Name)); return Found ? Found->Get() : nullptr; }
	USoundBase* Sound(const TCHAR* Name) const { const TObjectPtr<USoundBase>* Found = Sounds.Find(FName(Name)); return Found ? Found->Get() : nullptr; }
	UMaterialInterface* Material(const TCHAR* Name) const { const TObjectPtr<UMaterialInterface>* Found = Materials.Find(FName(Name)); return Found ? Found->Get() : nullptr; }
};
