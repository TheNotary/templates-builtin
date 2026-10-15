using './main.bicep'

param foundryResourceGroupName = readEnvironmentVariable('FOUNDRY_RESOURCE_GROUP_NAME')
param decisionCapacity = int(readEnvironmentVariable('DECISION_CAPACITY', '10'))
