// Everything that moves: the bike, its rider, the crew, the traffic, the lights, sparks, smoke and rain, the sounds and the camera.
// rb::World does the thinking; this gives it the keys and shows what comes out.
#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "RideMore.h"
#include "BikePawn.generated.h"

class ARearboundStage;
class UAudioComponent;
class UCameraComponent;
class UInstancedStaticMeshComponent;
class ULocalLightComponent;
class UMaterialInstanceDynamic;
class UPointLightComponent;
class UPoseableMeshComponent;
class UPrimitiveComponent;
class URearboundSave;
class URearboundSky;
class USceneComponent;
class USpotLightComponent;
class UStaticMeshComponent;

/** One rider and his bike, as they are drawn. */
USTRUCT()
struct FRearboundFigure
{
	GENERATED_BODY()

	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Parts;
	UPROPERTY() TObjectPtr<UPoseableMeshComponent> Rider;
	UPROPERTY() TObjectPtr<USpotLightComponent> Lamp;
	UPROPERTY() TObjectPtr<UPointLightComponent> Glow;
	/** On his head: a hat or helmet, hair, and glasses or a scarf. */
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Gear;
	rb::Wear Wear;
	bool bDressed = false, bEyes = false;
	int32 Bike = -1;
	uint32 Paint = 1, Dye = 1;
	bool bShown = true;
};

/** One car, as it is drawn. */
USTRUCT()
struct FRearboundCar
{
	GENERATED_BODY()

	UPROPERTY() TObjectPtr<UStaticMeshComponent> Body;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> Trailer;
	UPROPERTY() TArray<TObjectPtr<UMaterialInstanceDynamic>> Brakes;
	UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> Red;
	UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> Blue;
	UPROPERTY() TObjectPtr<UPointLightComponent> Siren;
};

UCLASS()
class REARBOUND_API ABikePawn : public APawn
{
	GENERATED_BODY()

public:
	ABikePawn();
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
	virtual void Tick(float DeltaSeconds) override;

	const rb::Touch& GetTouch() const { return Touch; }
	const rb::World* GetWorldOfHis() const { return World.Get(); }
	FString Said;           // the last thing worth telling him
	float SaidFor = 1000;   // seconds since
	bool bSaidLoud = false;
	FString Missing;        // what the setup script has not made yet

private:
	UPROPERTY() TObjectPtr<UCameraComponent> Camera;
	UPROPERTY() TArray<FRearboundFigure> Figures;
	UPROPERTY() TArray<FRearboundCar> Cars;
	UPROPERTY() TArray<TObjectPtr<USpotLightComponent>> CarLamps;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Gates;
	UPROPERTY() TObjectPtr<UPointLightComponent> SparkLight;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Streaks;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Puffs;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Rain;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Marks;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Coins;
	UPROPERTY() TMap<FName, TObjectPtr<UAudioComponent>> Loops;
	UPROPERTY() TObjectPtr<ARearboundStage> Stage;
	UPROPERTY() TObjectPtr<URearboundSave> Save;
	UPROPERTY() TObjectPtr<URearboundSky> Sky;
	TSharedPtr<rb::World> World;
	rb::Touch Touch;
	bool bPointing = false;
	TArray<FName> BoneNames;
	TArray<FTransform> BoneStarts;
	float SaveIn = 0, Clock = 0;
	int32 LaidShown = 0;
	bool bPushing = false, bRained = true;

	void Place(USceneComponent* Part);
	UStaticMeshComponent* AddPart(const TCHAR* MeshName);
	UInstancedStaticMeshComponent* AddMany(const TCHAR* MeshName, const TCHAR* MaterialName, int32 Count, int32 Floats);
	void AddFigure();
	void AddCar(int32 Kind, int32 Index);
	void Loop(const TCHAR* SoundName, double Volume, double Pitch, const TCHAR* Key = nullptr);
	void Play(const TCHAR* SoundName, double Volume, double Pitch = 1);
	void Say(const FString& What, bool bLoud = false);
	void Store();
	void ReadKeys(rb::Controls& Controls, rb::Keys& Keys);
	void Hear(const rb::Event& Event);
	void Show();
	void ShowFigure(FRearboundFigure& Figure, const rb::Figure& From, double Dark);
	void Dress(FRearboundFigure& Figure, const rb::Look& Look, bool bEyes);
	void Fingers(rb::Controls& Controls, rb::Keys& Keys);
	void Rumble(float Strength, float Seconds);
	void ShowCars(double Dark);
	void ShowGrains();
	void Noise();
};
