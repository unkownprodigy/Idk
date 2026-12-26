// Stands in the level and holds what the game needs to load. Content/Python/rearbound_setup.py fills it in.
#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RearboundStage.generated.h"

class UStaticMesh;
class USkeletalMesh;
class USoundBase;

UCLASS()
class REARBOUND_API ARearboundStage : public AActor
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") TMap<FName, TObjectPtr<UStaticMesh>> Meshes;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") TMap<FName, TObjectPtr<USoundBase>> Sounds;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") TObjectPtr<USkeletalMesh> Rider;
	/** 0 by day, 1 at night: whether the bike and the cars have their lamps on. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rearbound") float Dark = 0.4f;

	UFUNCTION(BlueprintCallable, Category = "Rearbound") void AddMesh(FName Name, UStaticMesh* Asset) { Meshes.Add(Name, Asset); }
	UFUNCTION(BlueprintCallable, Category = "Rearbound") void AddSound(FName Name, USoundBase* Asset) { Sounds.Add(Name, Asset); }
	UStaticMesh* Mesh(const TCHAR* Name) const { const TObjectPtr<UStaticMesh>* Found = Meshes.Find(FName(Name)); return Found ? Found->Get() : nullptr; }
	USoundBase* Sound(const TCHAR* Name) const { const TObjectPtr<USoundBase>* Found = Sounds.Find(FName(Name)); return Found ? Found->Get() : nullptr; }
};
