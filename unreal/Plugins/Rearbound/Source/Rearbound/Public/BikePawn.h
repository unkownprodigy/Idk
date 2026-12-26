// The bike, its rider, the traffic and the camera. rb::RideGame does the thinking; this gives it the keys and shows what comes out.
#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "RideGame.h"
#include "BikePawn.generated.h"

class ARearboundStage;
class UAudioComponent;
class UCameraComponent;
class UMaterialInstanceDynamic;
class UPoseableMeshComponent;
class URearboundSave;
class USpotLightComponent;
class UStaticMeshComponent;

UCLASS()
class REARBOUND_API ABikePawn : public APawn
{
	GENERATED_BODY()

public:
	ABikePawn();
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
	virtual void Tick(float DeltaSeconds) override;

	const rb::RideGame* GetGame() const { return Game.Get(); }
	URearboundSave* GetSave() const { return Save; }
	FString Said;           // the last thing worth telling him
	float SaidFor = 1000;   // seconds since
	bool bSaidLoud = false;
	float Riding = 0;       // seconds since the start, for the list of keys
	FString Missing;        // what the setup script has not made yet

private:
	UPROPERTY() TObjectPtr<UCameraComponent> Camera;
	UPROPERTY() TObjectPtr<UPoseableMeshComponent> Rider;
	UPROPERTY() TObjectPtr<USpotLightComponent> HeadLamp;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Parts;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Cars;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Trailers;
	UPROPERTY() TArray<TObjectPtr<UMaterialInstanceDynamic>> TailLamps;
	UPROPERTY() TMap<FName, TObjectPtr<UAudioComponent>> Loops;
	UPROPERTY() TObjectPtr<ARearboundStage> Stage;
	UPROPERTY() TObjectPtr<URearboundSave> Save;
	TSharedPtr<rb::RideGame> Game;
	TArray<FName> BoneNames;
	TArray<FTransform> BoneStarts;
	float SaveIn = 0;

	UStaticMeshComponent* AddPart(const TCHAR* MeshName);
	void Loop(const TCHAR* SoundName, double Volume, double Pitch);
	void Play(const TCHAR* SoundName, double Volume, double Pitch = 1);
	void Say(const FString& What, bool bLoud = false);
	void Dress();
	void Store();
	void ReadKeys(rb::Controls& Controls);
	void Hear(const rb::Event& Event);
	void Show();
	void Noise();
};
